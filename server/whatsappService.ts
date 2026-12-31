import axios from 'axios';
import type { EmailOrderDetails } from './emailService.js';

export interface WhatsAppNotifyResult {
  channel: 'whatsapp';
  recipient: string;
  sent: boolean;
  reason?: string;
}

function cleanIndianOrIntlPhone(raw?: string): string {
  const rawBase = String(raw || '').split('@')[0];
  let digits = rawBase.replace(/\D/g, '').replace(/^0+/, '');
  if (!digits) return '';
  if (digits.length === 10) {
    digits = `91${digits}`;
  }
  if (digits.length < 10 || digits.length > 15) return '';
  return digits;
}

function getStatusHeadline(status?: string): string {
  const s = String(status || 'pending').toLowerCase();
  if (s === 'pending' || s === 'placed') return 'NEW ORDER RECEIVED';
  if (s === 'packed') return 'ORDER PACKED';
  if (s.includes('delivery')) return 'OUT FOR DELIVERY';
  if (s === 'delivered') return 'ORDER DELIVERED';
  if (s === 'cancelled') return 'ORDER CANCELLED';
  return `ORDER UPDATE (${s.toUpperCase()})`;
}

function formatShopOwnerOrderMessage(order: EmailOrderDetails, customTitle?: string): string {
  const shortId = String(order.orderId || '').slice(-8).toUpperCase();
  const headline = customTitle ? customTitle.toUpperCase() : getStatusHeadline(order.status);
  const itemLines = (order.items || [])
    .slice(0, 20)
    .map((item) => `• ${item.quantity}x ${item.name} — ₹${Number(item.price || 0) * Number(item.quantity || 1)}`)
    .join('\n');

  const lines = [
    `*ZYPTO — ${headline}*`,
    `Order: #${shortId}`,
    order.shopName ? `Shop: ${order.shopName}` : null,
    `Customer: ${order.customerName || 'Customer'}${order.userPhone ? ` (${order.userPhone})` : ''}`,
    itemLines ? `\n*Items:*\n${itemLines}` : null,
    `\n*Total:* ₹${Number(order.total || 0).toFixed(2)} (${order.paymentMethod || 'COD'})`,
    order.deliveryAddress ? `Address: ${order.deliveryAddress}` : null,
  ].filter(Boolean);

  return lines.join('\n');
}

/**
 * Sends order lifecycle updates strictly to the SHOP OWNER's phone number
 * via the configured Baileys WhatsApp API server. Customer numbers are never messaged.
 */
export async function sendShopOwnerWhatsAppUpdate(
  order: EmailOrderDetails,
  customTitle?: string
): Promise<WhatsAppNotifyResult | null> {
  const serverUrl = String(process.env.WA_SERVER_URL || '').trim().replace(/\/$/, '');
  const apiKey = String(process.env.WA_API_KEY || '').trim();
  const shopOwnerPhone = cleanIndianOrIntlPhone(order.shopPhone);

  if (!shopOwnerPhone) {
    return null;
  }

  if (!serverUrl || !apiKey) {
    return {
      channel: 'whatsapp',
      recipient: shopOwnerPhone,
      sent: false,
      reason: 'WA_SERVER_URL or WA_API_KEY not configured',
    };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(serverUrl);
    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
      return {
        channel: 'whatsapp',
        recipient: shopOwnerPhone,
        sent: false,
        reason: 'Invalid WA_SERVER_URL protocol',
      };
    }
  } catch {
    return {
      channel: 'whatsapp',
      recipient: shopOwnerPhone,
      sent: false,
      reason: 'Invalid WA_SERVER_URL',
    };
  }

  const message = formatShopOwnerOrderMessage(order, customTitle);

  try {
    await axios.post(
      `${parsedUrl.origin}/send`,
      {
        phone: shopOwnerPhone,
        message,
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
        },
        timeout: 8000,
      }
    );

    return {
      channel: 'whatsapp',
      recipient: shopOwnerPhone,
      sent: true,
    };
  } catch (error: any) {
    const reason =
      error?.response?.data?.error ||
      error?.message ||
      'WhatsApp request failed';
    console.warn('Shop owner WhatsApp update skipped/failed:', reason);
    return {
      channel: 'whatsapp',
      recipient: shopOwnerPhone,
      sent: false,
      reason,
    };
  }
}
