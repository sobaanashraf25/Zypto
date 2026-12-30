import { doc, runTransaction, increment, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { OrderStatus } from '../types';

export interface ReservedItem {
  id: string;
  name: string;
  quantity: number;
  remainingStock: number | null;
}

/**
 * Atomically checks live Firestore stock for every unique product in the cart,
 * decrements stock, and sets `available: nextStock > 0` so two customers can
 * never oversell the last item. Returns the exact items reserved so callers
 * can roll them back if order creation fails afterward.
 */
export async function reserveStockForCart(
  cartItems: Array<{ id?: string; name?: string; quantity: number; stock?: number }>
): Promise<ReservedItem[]> {
  const aggregated = new Map<string, { name: string; quantity: number }>();

  for (const item of cartItems) {
    if (!item.id || item.id === 'zypto-gold-sub') continue;
    const qty = Math.max(0, Number(item.quantity) || 0);
    if (qty <= 0) continue;
    const prev = aggregated.get(item.id);
    if (prev) {
      prev.quantity += qty;
    } else {
      aggregated.set(item.id, { name: item.name || 'Item', quantity: qty });
    }
  }

  const entries = Array.from(aggregated.entries());
  if (entries.length === 0) return [];

  return runTransaction(db, async (transaction) => {
    // Firestore requires all reads before any writes inside a transaction
    const snapshots = await Promise.all(
      entries.map(([productId]) => transaction.get(doc(db, 'foodItems', productId)))
    );

    const reserved: ReservedItem[] = [];
    const writes: Array<{ ref: ReturnType<typeof doc>; nextStock: number }> = [];

    for (let i = 0; i < entries.length; i++) {
      const [productId, { name, quantity }] = entries[i];
      const snap = snapshots[i];
      if (!snap.exists()) {
        throw new Error(`${name} is no longer available.`);
      }
      const data = snap.data();
      if (data.available === false) {
        throw new Error(`${name} is currently out of stock.`);
      }
      if (typeof data.stock === 'number') {
        if (data.stock < quantity) {
          throw new Error(
            data.stock <= 0
              ? `${name} is out of stock.`
              : `Only ${data.stock} left for ${name}.`
          );
        }
        const nextStock = data.stock - quantity;
        writes.push({ ref: doc(db, 'foodItems', productId), nextStock });
        reserved.push({ id: productId, name, quantity, remainingStock: nextStock });
      } else {
        reserved.push({ id: productId, name, quantity, remainingStock: null });
      }
    }

    for (const w of writes) {
      transaction.update(w.ref, {
        stock: w.nextStock,
        available: w.nextStock > 0,
      });
    }

    return reserved;
  });
}

/**
 * Best-effort rollback if order document creation fails after stock was reserved.
 */
export async function releaseReservedStock(reserved: ReservedItem[]): Promise<void> {
  const tracked = reserved.filter((r) => r.remainingStock !== null && r.quantity > 0);
  if (tracked.length === 0) return;

  await runTransaction(db, async (transaction) => {
    for (const item of tracked) {
      transaction.update(doc(db, 'foodItems', item.id), {
        stock: increment(item.quantity),
        available: true,
      });
    }
  });
}

/**
 * Atomically transitions an order status and, when cancelling/declining,
 * restores product stock exactly once (guarded by `stockRestored` on the order)
 * so Shop and Admin can never double-restore inventory.
 */
export async function updateOrderStatusWithInventorySync(
  orderId: string,
  nextStatus: OrderStatus,
  extraFields: Record<string, any> = {}
): Promise<{ stockRestoredNow: boolean }> {
  const orderRef = doc(db, 'orders', orderId);
  const isCancelLike = nextStatus === 'cancelled' || nextStatus === 'declined';

  return runTransaction(db, async (transaction) => {
    const orderSnap = await transaction.get(orderRef);
    if (!orderSnap.exists()) {
      throw new Error('Order not found');
    }

    const orderData = orderSnap.data() as any;
    const prevStatus = orderData.status as OrderStatus;
    const alreadyRestored = orderData.stockRestored === true;
    const wasCancelLike = prevStatus === 'cancelled' || prevStatus === 'declined';

    const shouldRestoreStock = isCancelLike && !alreadyRestored && !wasCancelLike;
    const updatePayload: Record<string, any> = {
      ...extraFields,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };

    if (shouldRestoreStock) {
      const items: Array<{ id?: string; quantity?: number }> = Array.isArray(orderData.items)
        ? orderData.items
        : [];
      const aggregated = new Map<string, number>();
      for (const item of items) {
        if (!item.id || item.id === 'zypto-gold-sub') continue;
        const qty = Math.max(0, Number(item.quantity) || 0);
        if (qty > 0) aggregated.set(item.id, (aggregated.get(item.id) || 0) + qty);
      }

      const productIds = Array.from(aggregated.keys());
      const productSnaps = await Promise.all(
        productIds.map((pid) => transaction.get(doc(db, 'foodItems', pid)))
      );

      for (let i = 0; i < productIds.length; i++) {
        const snap = productSnaps[i];
        if (!snap.exists()) continue;
        const pData = snap.data();
        if (typeof pData.stock === 'number') {
          const restoredStock = pData.stock + (aggregated.get(productIds[i]) || 0);
          transaction.update(doc(db, 'foodItems', productIds[i]), {
            stock: restoredStock,
            available: restoredStock > 0,
          });
        }
      }

      updatePayload.stockRestored = true;
    }

    transaction.update(orderRef, updatePayload);
    return { stockRestoredNow: shouldRestoreStock };
  });
}

/**
 * Atomically claims an unassigned order for a delivery partner so two riders
 * tapping Accept at the same instant cannot overwrite each other.
 */
export async function claimOrderForPartner(
  orderId: string,
  partnerInfo: {
    deliveryPartnerId: string;
    deliveryPartnerAuthUid?: string | null;
    deliveryPartnerName: string;
    deliveryPartnerPhone: string;
    deliveryPartnerVehicleName?: string;
    deliveryPartnerVehicleNumber?: string;
  }
): Promise<void> {
  const orderRef = doc(db, 'orders', orderId);

  await runTransaction(db, async (transaction) => {
    const orderSnap = await transaction.get(orderRef);
    if (!orderSnap.exists()) {
      throw new Error('Order no longer exists.');
    }
    const data = orderSnap.data() as any;
    if (['cancelled', 'declined', 'delivered'].includes(data.status)) {
      throw new Error(`Order is already ${data.status}.`);
    }
    if (data.deliveryPartnerId && data.deliveryPartnerId !== partnerInfo.deliveryPartnerId) {
      throw new Error('Another delivery partner just accepted this order.');
    }

    transaction.update(orderRef, {
      deliveryPartnerId: partnerInfo.deliveryPartnerId,
      deliveryPartnerAuthUid: partnerInfo.deliveryPartnerAuthUid || null,
      deliveryPartnerName: partnerInfo.deliveryPartnerName,
      deliveryPartnerPhone: partnerInfo.deliveryPartnerPhone,
      deliveryPartnerVehicleName: partnerInfo.deliveryPartnerVehicleName || '',
      deliveryPartnerVehicleNumber: partnerInfo.deliveryPartnerVehicleNumber || '',
      updatedAt: new Date().toISOString(),
    });
  });
}
