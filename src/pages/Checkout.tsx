import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { 
  ArrowLeft, MapPin, CreditCard, ChevronRight, CheckCircle2, 
  Gift, Truck, Smartphone, ShieldCheck, Clock, MessageSquare, X, Zap 
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { db } from '../firebase';
import { 
  collection, addDoc, serverTimestamp, doc, updateDoc, 
  increment, arrayUnion, query, where, getDocs, getDoc 
} from 'firebase/firestore';
import { sendAdminOrderNotification, sendOrderUpdateEmail, sendNewOrderEmails } from '../services/emailService';
import { calculateDistance, ZYPTO_STORE_COORDS } from '../lib/distance';
import { playSound } from '../lib/audio';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import axios from 'axios';
import { Order } from '../types';
import { getApiBaseUrl, getCloudFunctionsUrl } from '../config';
import ScratchCard from '../components/ScratchCard';
import { LocationPickerModal } from '../components/maps/LocationPickerModal';
import { PlaceAutocompleteInput } from '../components/maps/PlaceAutocompleteInput';
import { reserveStockForCart, releaseReservedStock, ReservedItem } from '../lib/inventory';
import { calculateOrderBill } from '../lib/pricing';
import { useBackHandler, useSafeBack } from '../lib/backHandler';

const Checkout: React.FC = () => {
  const { cart, profile, clearCart, userLocation, shops, shopSettings, addCoupon, hasGoldSubscription, buySubscription, user } = useAppContext();
  const navigate = useNavigate();
  const safeBack = useSafeBack('/cart');
  const location = useLocation();
  const checkoutData = location.state || {};

  const [address, setAddress] = useState(profile?.address || '');
  const [customerName, setCustomerName] = useState(profile?.name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [email, setEmail] = useState(profile?.email || user?.email || '');
  const [paymentMethod] = useState<'COD'>('COD');
  const [isPlacing, setIsPlacing] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null);
  const [isApplying, setIsApplying] = useState(false);
  const [selectedCoords, setSelectedCoords] = useState<{ lat: number; lng: number } | null>(userLocation || null);
  const [isMapPickerOpen, setIsMapPickerOpen] = useState(false);

  React.useEffect(() => {
    setIsPlacing(false);
  }, []);

  React.useEffect(() => {
    if (profile) {
      if (!customerName) setCustomerName(profile.name || '');
      if (!phone) setPhone(profile.phone || '');
      if (!address) setAddress(profile.address || '');
      if (!email && (profile.email || user?.email)) setEmail(profile.email || user?.email || '');
    }
  }, [profile, user]);
  const [isSuccess, setIsSuccess] = useState(false);
  const [animPhase, setAnimPhase] = useState<'initial' | 'green_fill' | 'reveal'>('initial');
  const [orderId, setOrderId] = useState('');
  const [showScratchCard, setShowScratchCard] = useState(false);
  const [rewardCode, setRewardCode] = useState('');
  const [isRewardScratched, setIsRewardScratched] = useState(false);

  useBackHandler(showScratchCard, () => setShowScratchCard(false));

  // Always recalculate subtotal & fees from live cart + live Admin shopSettings
  // so refreshing /checkout or tampering with navigation state cannot bypass fees.
  const subtotal = cart.reduce((acc, item) => {
    const basePrice = item.selectedVariant ? item.selectedVariant.price : item.price;
    const extrasPrice = (item.selectedExtras || []).reduce((s, e) => s + e.price, 0);
    return acc + (basePrice + extrasPrice) * item.quantity;
  }, 0);
  const discount = checkoutData.discount ?? 0;
  const isProAdded = Boolean(checkoutData.isProAdded);
  const couponCode = checkoutData.couponCode || null;
  const couponId = checkoutData.couponId || null;
  const distance = checkoutData.distance || 1;
  const donationAmount = Math.max(0, Number(checkoutData.donationAmount) || 0);

  const rawDiscount = appliedCoupon
    ? appliedCoupon.discountType === 'percentage'
      ? Math.round(subtotal * (appliedCoupon.discountValue / 100))
      : appliedCoupon.discountValue
    : discount;

  const bill = calculateOrderBill({
    subtotal,
    discount: rawDiscount,
    hasPro: hasGoldSubscription,
    isProAdded,
    donationAmount,
    paymentMethod,
    shopSettings,
  });

  const {
    discount: finalDiscount,
    deliveryFee,
    handlingFee,
    smallCartFee,
    proFee,
    platformFee,
    packagingFee,
    surgeFee,
    rainFee,
    convenienceFee,
    codCharge,
    taxPercentage,
    taxAmount,
    total: finalTotal,
  } = bill;
  const total = finalTotal;

  const applyCoupon = async () => {
    if (!couponInput.trim()) return;
    setIsApplying(true);
    try {
      const q = query(collection(db, 'coupons'), where('code', '==', couponInput.trim().toUpperCase()));
      const snap = await getDocs(q);
      
      if (snap.empty) {
        toast.error('Invalid coupon code');
        setIsApplying(false);
        return;
      }

      const couponData = { id: snap.docs[0].id, ...snap.docs[0].data() } as any;

      if (!couponData.active) {
        toast.error('This coupon is no longer active');
        setIsApplying(false);
        return;
      }

      if (couponData.expiryDate) {
        const expDate = new Date(`${couponData.expiryDate}T23:59:59.999`);
        if (Number.isFinite(expDate.getTime()) && expDate < new Date()) {
          toast.error('Coupon has expired');
          setIsApplying(false);
          return;
        }
      }

      if (couponData.maxUsage > 0 && (couponData.usedCount || 0) >= couponData.maxUsage) {
        toast.error('Coupon usage limit reached');
        setIsApplying(false);
        return;
      }

      if (subtotal < (couponData.minOrder || 0)) {
        toast.error(`Minimum order amount for this coupon is ₹${couponData.minOrder}`);
        setIsApplying(false);
        return;
      }

      const alreadyUsed =
        profile?.usedCoupons?.includes(couponData.code) ||
        (Array.isArray(couponData.usedBy) && profile?.uid && couponData.usedBy.includes(profile.uid));
      if (alreadyUsed) {
        toast.error('You have already used this coupon');
        setIsApplying(false);
        return;
      }

      setAppliedCoupon(couponData);
      toast.success('Coupon applied!');
    } catch (error) {
      toast.error('Error applying coupon');
    } finally {
      setIsApplying(false);
    }
  };

  const finalCouponCode = appliedCoupon?.code || couponCode;
  const finalCouponId = appliedCoupon?.id || couponId;

  const completeOrderPlacement = async () => {
    const currentUserId = user?.uid || profile?.uid;
    
    if (!currentUserId || !user) {
      toast.error('Authentication session lost. Please login again.');
      setIsPlacing(false);
      navigate('/login', { state: { from: location } });
      return;
    }

    setIsPlacing(true);
    let reservedItems: ReservedItem[] = [];
    const createdOrders: Order[] = [];
    try {
      if (cart.length === 0) throw new Error('Cart is empty');
      if (!address || !address.trim()) throw new Error('Delivery address is required');
      if (!phone || !phone.trim()) throw new Error('Phone number is required');

      // Atomically verify & reserve live stock across all shops before placing orders
      reservedItems = await reserveStockForCart(cart);

      const userPos = selectedCoords || userLocation || profile?.userLocation || ZYPTO_STORE_COORDS;

      // Group cart by shopId
      const itemsByShop = cart.reduce((acc: Record<string, any[]>, item: any) => {
        const sId = item.shopId || 'zypto-1'; // fallback
        if (!acc[sId]) acc[sId] = [];
        acc[sId].push(item);
        return acc;
      }, {});

      const shopIds = Object.keys(itemsByShop);
      const shopLogo = shopSettings?.logoImage || 'https://letszypto.vercel.app/zypto-logo.png';

      // Create a separate order per shop
      for (let i = 0; i < shopIds.length; i++) {
        const sId = shopIds[i];
        const shopItems = itemsByShop[sId];

        // Fetch shop details for name, location, and email
        const shopDocRef = doc(db, 'shops', sId);
        const shopDocSnap = await getDoc(shopDocRef);
        const shopData = shopDocSnap.exists() ? shopDocSnap.data() : null;
        const currentShopName = shopData?.name || 'Zypto Shop';
        const currentShopLocation = shopData?.location || ZYPTO_STORE_COORDS;
        const currentShopEmail = shopData?.email || null;
        const currentShopPhone = String(shopData?.phone || shopSettings?.shopPhone || '').trim();

        // Calculate subtotal for this shop
        let shopSubtotal = 0;
        const mappedItems = shopItems.map(item => {
          const basePrice = item.selectedVariant ? item.selectedVariant.price : item.price;
          const extrasPrice = (item.selectedExtras || []).reduce((s: number, e: any) => s + e.price, 0);
          const itemTotal = (basePrice + extrasPrice) * item.quantity;
          shopSubtotal += itemTotal;
          return {
            id: item.id || 'unknown',
            name: item.name || 'Unknown Item',
            price: Number(basePrice + extrasPrice) || 0,
            quantity: Number(item.quantity) || 1,
            image: item.image || '',
            selectedVariant: item.selectedVariant || null,
            selectedExtras: item.selectedExtras || [],
            specialInstructions: (item.specialInstructions || '').trim(),
            shopId: sId
          };
        });

        // Fees apply only to the first order to avoid duplicates
        const sDeliveryFee = i === 0 ? Number(deliveryFee) || 0 : 0;
        const sHandlingFee = i === 0 ? Number(handlingFee) || 0 : 0;
        const sSmallCartFee = i === 0 ? Number(smallCartFee) || 0 : 0;
        const sProFee = i === 0 ? Number(proFee) || 0 : 0;
        const sPlatformFee = i === 0 ? Number(platformFee) || 0 : 0;
        const sPackagingFee = i === 0 ? Number(packagingFee) || 0 : 0;
        const sSurgeFee = i === 0 ? Number(surgeFee) || 0 : 0;
        const sRainFee = i === 0 ? Number(rainFee) || 0 : 0;
        const sConvenienceFee = i === 0 ? Number(convenienceFee) || 0 : 0;
        const sCodCharge = i === 0 ? Number(codCharge) || 0 : 0;
        const sTaxAmount = i === 0 ? Number(taxAmount) || 0 : 0;
        const sDiscount = i === 0 ? Math.min(Number(finalDiscount) || 0, shopSubtotal) : 0;
        const sDonationAmount = i === 0 ? Number(donationAmount) || 0 : 0;

        const sTotal = Math.max(
          0,
          Math.round(
            (shopSubtotal -
              sDiscount +
              sDeliveryFee +
              sHandlingFee +
              sSmallCartFee +
              sProFee +
              sPlatformFee +
              sPackagingFee +
              sSurgeFee +
              sRainFee +
              sConvenienceFee +
              sCodCharge +
              sTaxAmount +
              sDonationAmount) *
              100
          ) / 100
        );

        // Collect admin emails (include master adminEmail from settings if configured)
        const adminsSnap = await getDocs(query(collection(db, 'users'), where('role', '==', 'admin')));
        const adminEmails: string[] = [];
        if (shopSettings?.adminEmail) {
          adminEmails.push(shopSettings.adminEmail.trim().toLowerCase());
        }
        adminsSnap.forEach(doc => {
          const em = (doc.data().email || '').trim().toLowerCase();
          if (em && !adminEmails.includes(em)) {
            adminEmails.push(em);
          }
        });
        if (adminEmails.length === 0) {
          adminEmails.push('letszypto@gmail.com');
        }
        const finalAdminEmail = adminEmails.join(',');

        // Collect ONLY the assigned shop's email(s)
        const shopManagersSnap = await getDocs(query(collection(db, 'users'), where('shopId', '==', sId)));
        const shopEmails: string[] = [];
        if (currentShopEmail) shopEmails.push(currentShopEmail.trim().toLowerCase());

        shopManagersSnap.forEach(doc => {
          const userData = doc.data();
          const em = (userData.email || '').trim().toLowerCase();
          if (userData.role === 'shop' && em && !shopEmails.includes(em)) {
            shopEmails.push(em);
          }
        });
        const finalShopEmail = shopEmails.join(',');

        const subOrderData: any = {
          userId: user?.uid || null,
          userName: (customerName || profile?.name || 'Guest').trim(),
          userPhone: (phone || profile?.phone || '').trim(),
          userEmail: email.trim(),
          adminEmail: finalAdminEmail,
          shopEmail: finalShopEmail,
          shopPhone: currentShopPhone,
          userLocation: userPos,
          shopId: sId,
          shopName: currentShopName,
          shopLocation: currentShopLocation,
          items: mappedItems,
          subtotal: shopSubtotal,
          discount: sDiscount,
          couponCode: i === 0 ? (finalCouponCode || null) : null,
          couponId: i === 0 ? (finalCouponId || null) : null,
          total: sTotal,
          donationAmount: sDonationAmount,
          deliveryFee: sDeliveryFee,
          handlingFee: sHandlingFee,
          smallCartFee: sSmallCartFee,
          platformFee: sPlatformFee,
          packagingFee: sPackagingFee,
          surgeFee: sSurgeFee,
          rainFee: sRainFee,
          convenienceFee: sConvenienceFee,
          codCharge: sCodCharge,
          taxPercentage: i === 0 ? taxPercentage : 0,
          taxAmount: sTaxAmount,
          proFee: sProFee,
          status: 'pending',
          paymentMethod: 'COD',
          paymentStatus: 'pending',
          address: (address || profile?.address || '').trim(),
          distance: Number(distance) || 0,
          otp: Math.floor(1000 + Math.random() * 9000).toString(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        const docRef = await addDoc(collection(db, 'orders'), subOrderData);
        const newOrderId = docRef.id;
        const fullOrder = { ...subOrderData, id: newOrderId } as Order;
        createdOrders.push(fullOrder);

        // Notify unified email service (Customer, Admin, Shop) via letszypto@gmail.com
        if (shopSettings?.emailNotificationsEnabled !== false) {
          try {
            const customerEmail = (profile?.email || user?.email || subOrderData.userEmail || '').trim();
            if (customerEmail || subOrderData.shopEmail || subOrderData.shopPhone || subOrderData.adminEmail) {
              sendNewOrderEmails(customerEmail, subOrderData.adminEmail, subOrderData.shopEmail, fullOrder).catch(e => console.error('Unified email error:', e));
            }
          } catch (err) {
            console.error('Unified email error:', err);
          }
        }

      } // end shop loop

      setOrderId(createdOrders[0].id);

      // Send low-stock alerts using the exact post-transaction remaining stock
      for (const r of reservedItems) {
        if (r.remainingStock !== null && r.remainingStock <= 5) {
          const matchedItem = cart.find((c: any) => c.id === r.id);
          await addDoc(collection(db, 'notifications'), {
            title: r.remainingStock === 0 ? 'Out of Stock Alert' : 'Low Stock Alert',
            body:
              r.remainingStock === 0
                ? `${r.name} is now out of stock and hidden from customers.`
                : `${r.name} is running low on stock (${r.remainingStock} left).`,
            target: 'shop',
            read: false,
            shopId: matchedItem?.shopId || 'zypto-1',
            createdAt: serverTimestamp(),
          }).catch(() => {});
        }
      }

      if (finalCouponId && !finalCouponId.startsWith('reward-')) {
        await updateDoc(doc(db, 'coupons', finalCouponId), {
          usedCount: increment(1),
          usedBy: profile?.uid ? arrayUnion(profile.uid) : []
        });
      }

      const hasSubInCart = cart.some(item => item.id === 'zypto-gold-sub') || isProAdded;
      if (hasSubInCart) {
        await buySubscription();
      }

      if (finalCouponCode && profile?.uid) {
        const currentUsed = profile.usedCoupons || [];
        if (!currentUsed.includes(finalCouponCode)) {
          await updateDoc(doc(db, 'users', profile.uid), {
            usedCoupons: [...currentUsed, finalCouponCode]
          });
        }
      }

      const updates: any = {};
      const trimmedName = (customerName || '').trim();
      const trimmedPhone = (phone || '').trim();
      if (trimmedName && (!profile?.name || profile.name !== trimmedName)) updates.name = trimmedName;
      if (trimmedPhone && (!profile?.phone || profile.phone !== trimmedPhone)) updates.phone = trimmedPhone;
      
      if (Object.keys(updates).length > 0 && profile?.uid) {
        await updateDoc(doc(db, 'users', profile.uid), updates);
      }

      if (donationAmount > 0) {
        try {
          const donorEntry = {
            id: Date.now().toString(),
            name: (customerName || profile?.name || 'Anonymous').trim(),
            amount: donationAmount,
            message: 'App Supported via Checkout',
            date: new Date().toISOString()
          };
          await updateDoc(doc(db, 'settings', 'shop'), {
            donations: arrayUnion(donorEntry)
          });
        } catch (donErr) {
          console.error('Failed to append donation to global list', donErr);
        }
      }

      if (createdOrders.length > 0) {
        setOrderId(createdOrders[0].id);
      }
      
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
      let code = 'ZYPTO';
      for (let i = 0; i < 4; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      setRewardCode(code);

      setIsSuccess(true);
      setAnimPhase('green_fill');
      setTimeout(() => {
        setAnimPhase('reveal');
        setShowScratchCard(true);
      }, 2500);
      clearCart();
      playSound('success');
      toast.success('Order placed successfully!');
    } catch (error: any) {
      // Roll back reserved stock only if no orders were saved yet
      if (reservedItems.length > 0 && createdOrders.length === 0) {
        releaseReservedStock(reservedItems).catch(() => {});
      }
      console.error('Order placement failure:', error);
      
      const errorMessage = error.code === 'permission-denied' 
        ? 'Access Denied: Please check if you are logged in correctly.'
        : `Order failed: ${error.message || 'Unknown error'}`;
      
      toast.error(errorMessage, {
        duration: 8000
      });
    } finally {
      setIsPlacing(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (isPlacing) {
      return;
    }

    setIsPlacing(true);

    try {
      if (shopSettings && !shopSettings.isOpen) {
        toast.error('Shop is currently closed. Please try again later.');
        setIsPlacing(false);
        return;
      }

      if (!customerName.trim()) {
        toast.error('Please enter your name');
        setIsPlacing(false);
        return;
      }

      if (!address.trim()) {
        toast.error('Please enter your delivery address');
        setIsPlacing(false);
        return;
      }

      if (!phone.trim() || phone.length < 10) {
        toast.error('Please enter a valid 10-digit phone number');
        setIsPlacing(false);
        return;
      }

      await completeOrderPlacement();
    } catch (err: any) {
      console.error('CRITICAL handlePlaceOrder failed:', err);
      toast.error('Internal Error: ' + err.message);
      setIsPlacing(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="h-screen bg-[#22c55e] flex flex-col items-center justify-center p-8 text-center max-w-md mx-auto relative overflow-hidden">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", damping: 14, stiffness: 200, delay: 0.1 }}
          className="relative z-10 flex flex-col items-center text-white"
        >
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", damping: 12, stiffness: 100, delay: 0.2 }}
            className="w-32 h-32 bg-white rounded-full flex items-center justify-center shadow-2xl shadow-green-900/20 mb-8"
          >
            <CheckCircle2 size={72} className="text-[#22c55e]" />
          </motion.div>
          <h2 className="text-4xl font-black tracking-tighter drop-shadow-md mb-4">Order Placed!</h2>
          <p className="text-white/90 text-sm font-medium leading-relaxed max-w-[280px] mb-12">
            Your order ID is <span className="font-bold">#{orderId.slice(-6).toUpperCase()}</span>. 
            Expect delivery in <span className="font-bold border-b border-white border-dashed">15 minutes</span>.
          </p>

          <div className="grid grid-cols-1 gap-4 w-full px-4">
            <button 
              onClick={() => navigate(`/orders/${orderId}`)}
              className="w-full bg-white text-[#22c55e] py-4 rounded-[2rem] text-sm font-black uppercase tracking-widest shadow-xl active:scale-[0.98] transition-all flex items-center justify-center gap-2"
            >
              Track Order <ChevronRight size={18} />
            </button>
            <button 
              onClick={() => navigate('/')}
              className="w-full text-xs font-black text-white/70 uppercase tracking-[0.25em] hover:text-white transition-colors py-4"
            >
              Back to menu
            </button>
          </div>
        </motion.div>

        <AnimatePresence>
          {showScratchCard && (
            <ScratchCard 
              code={rewardCode}
              isInitiallyScratched={isRewardScratched}
              onComplete={async (code) => {
                setIsRewardScratched(true);
                // Create a real coupon in Firestore with 7-day expiry and 1-use limit
                await addCoupon(code, 10); // 10% discount
                
                if (profile?.uid) {
                  const currentRewards = profile.rewards || [];
                  if (!currentRewards.includes(code)) {
                    await updateDoc(doc(db, 'users', profile.uid), {
                      rewards: [...currentRewards, code]
                    });
                  }
                }
              }}
              onClose={() => setShowScratchCard(false)}
            />
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="bg-bg-main min-h-screen pb-40 max-w-md mx-auto relative overflow-x-clip">
      <div
        className="bg-bg-glass backdrop-blur-xl border-b border-border-subtle px-4 py-6 flex items-center gap-4 sticky top-0 z-50 transition-colors"
        style={{ paddingTop: 'calc(1.5rem + env(safe-area-inset-top, 0px))' }}
      >
        <button 
          type="button"
          onClick={safeBack}
          className="p-3 bg-bg-elevated text-text-primary rounded-2xl shadow-soft hover:shadow-medium transition-all active:scale-90"
        >
          <ArrowLeft size={24} />
        </button>
        <h1 className="text-xl font-display font-bold tracking-tight text-text-primary uppercase italic">Checkout</h1>
      </div>

      <div className="p-6 space-y-6">
        {/* Delivery Header Info */}
        <div className="bg-accent text-white p-4 rounded-2xl flex items-center justify-between shadow-lg shadow-accent/20">
          <div className="flex items-center gap-3">
            <div className="bg-white/20 p-2 rounded-xl">
              <Clock size={20} />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest opacity-80">Delivery in</p>
              <p className="text-base font-black">15 Minutes</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-black uppercase tracking-widest opacity-80">Order from</p>
            <p className="text-sm font-black truncate max-w-[140px]">
              {(() => {
                const uniqueShopIds = Array.from(new Set(cart.map(i => i.shopId).filter(Boolean)));
                if (uniqueShopIds.length > 1) return `${uniqueShopIds.length} Nearby Shops`;
                const matched = shops?.find(s => s.id === uniqueShopIds[0]);
                return matched?.name || shopSettings?.shopName || 'Nearby Shop';
              })()}
            </p>
          </div>
        </div>

        {/* Customer Details */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-border-subtle">
          <div className="flex items-center gap-3 mb-6 sm:mb-8">
            <div className="w-1.5 h-6 bg-primary rounded-full shadow-[0_0_10px_rgba(255,56,92,0.5)]" />
            <h2 className="text-xs font-black text-text-muted uppercase tracking-[0.25em]">Coupon Code</h2>
          </div>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <input 
                type="text" 
                placeholder="ENTER COUPON" 
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                disabled={!!appliedCoupon}
                className="w-full bg-bg-sub border-2 border-border-subtle rounded-2xl px-6 py-4 text-xs font-black text-text-primary outline-none focus:border-primary/40 transition-all placeholder:text-text-muted shadow-inner"
              />
              {appliedCoupon && (
                <button 
                  onClick={() => {
                    setAppliedCoupon(null);
                    setCouponInput('');
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 bg-red-100 text-red-500 rounded-lg"
                >
                  <X size={14} />
                </button>
              )}
            </div>
            <button 
              onClick={applyCoupon}
              disabled={isApplying || !!appliedCoupon || !couponInput}
              className="bg-primary text-white px-6 rounded-2xl font-black text-[10px] uppercase tracking-widest disabled:opacity-50"
            >
              {isApplying ? '...' : (appliedCoupon ? 'Applied' : 'Apply')}
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 shadow-sm border border-border-subtle">
          <div className="flex items-center gap-3 mb-6 sm:mb-8">
            <div className="w-1.5 h-6 bg-primary rounded-full shadow-[0_0_10px_rgba(255,56,92,0.5)]" />
            <h2 className="text-xs font-black text-text-muted uppercase tracking-[0.25em]">Contact Info</h2>
          </div>
          <div className="space-y-4">
            <div className="relative group">
              <input 
                type="text" 
                placeholder="YOUR NAME" 
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full bg-bg-sub border-2 border-border-subtle rounded-2xl px-6 py-5 text-sm font-black text-text-primary outline-none focus:border-primary/40 transition-all placeholder:text-text-muted shadow-inner"
              />
            </div>
            <div className="relative group">
              <input 
                type="tel" 
                placeholder="MOBILE NUMBER" 
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                className="w-full bg-bg-sub border-2 border-border-subtle rounded-2xl px-6 py-5 text-sm font-black text-text-primary outline-none focus:border-primary/40 transition-all placeholder:text-text-muted shadow-inner"
              />
              <input 
                type="email" 
                placeholder="EMAIL ADDRESS" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full mt-4 bg-bg-sub border-2 border-border-subtle rounded-2xl px-6 py-5 text-sm font-black text-text-primary outline-none focus:border-primary/40 transition-all placeholder:text-text-muted shadow-inner"
              />
            </div>
          </div>
        </div>

        {/* Delivery Address */}
        <div className="bg-bg-card rounded-[2.5rem] p-6 sm:p-8 shadow-large border border-border-subtle">
          <div className="flex items-center justify-between mb-6 sm:mb-8">
            <div className="flex items-center gap-3">
              <div className="w-1.5 h-6 bg-primary rounded-full shadow-[0_0_10px_rgba(255,56,92,0.5)]" />
              <h2 className="text-xs font-black text-text-muted uppercase tracking-[0.25em]">Delivery Spot</h2>
            </div>
            <button 
              type="button"
              onClick={() => setIsMapPickerOpen(true)}
              className="text-[10px] font-black text-[#131313] uppercase tracking-widest bg-[#FFCE00] px-4 py-2 rounded-xl active:scale-95 transition-all border border-[#E5B800] flex items-center gap-1.5 shadow-sm"
            >
              <MapPin size={12} /> PICK ON MAP
            </button>
          </div>
          <PlaceAutocompleteInput
            onSelect={(place) => {
              setAddress(place.address);
              setSelectedCoords({ lat: place.lat, lng: place.lng });
              toast.success('Address selected!');
            }}
            locationBiasCenter={selectedCoords || userLocation || ZYPTO_STORE_COORDS}
            placeholder="Search street, bazaar, or landmark..."
            className="mb-3"
          />
          <textarea 
            placeholder="FULL ADDRESS (HOUSE NO, STREET, LANDMARK...)" 
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full bg-bg-sub border-2 border-border-subtle rounded-3xl p-6 text-sm font-black text-text-primary outline-none focus:border-primary/40 h-32 resize-none transition-all placeholder:text-text-muted shadow-inner"
          />
          <div className="flex items-start justify-between mt-4">
            <p className="text-[9px] text-text-muted font-bold tracking-widest uppercase flex-1 pr-6 leading-relaxed">
              * Fast delivery everywhere in Sherghati.
            </p>
          </div>
        </div>

        {/* Payment Method */}
        <div className="bg-bg-card rounded-[2.5rem] p-6 sm:p-8 shadow-large border border-border-subtle">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-1.5 h-6 bg-primary rounded-full shadow-[0_0_10px_rgba(253,208,23,0.5)]" />
            <h2 className="text-xs font-black text-text-muted uppercase tracking-[0.25em]">Payment Method</h2>
          </div>
          <div className="space-y-3">
            {/* Active: Cash on Delivery */}
            <div className="flex items-center gap-4 p-4 rounded-3xl border-2 border-accent bg-accent/5 shadow-soft">
              <div className="w-12 h-12 rounded-2xl bg-accent text-white flex items-center justify-center shrink-0">
                <Truck size={24} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-black uppercase tracking-wider text-text-primary">Cash on Delivery (COD)</p>
                <p className="text-[11px] font-medium text-text-secondary mt-0.5">Pay in cash when your order arrives</p>
              </div>
              <CheckCircle2 size={20} className="text-accent shrink-0" />
            </div>

            {/* Disabled: Online Payment Coming Soon */}
            <div
              aria-disabled="true"
              className="flex items-center gap-4 p-4 rounded-3xl border-2 border-dashed border-border-strong bg-bg-sub/60 opacity-80 select-none"
            >
              <div className="w-12 h-12 rounded-2xl bg-gray-200 text-gray-500 flex items-center justify-center shrink-0">
                <Smartphone size={22} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center flex-wrap gap-2">
                  <p className="text-xs font-black uppercase tracking-wider text-gray-700">Online Payment</p>
                  <span className="text-[9px] font-black uppercase tracking-widest text-amber-800 bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-full">
                    Coming Soon
                  </span>
                </div>
                <p className="text-[11px] font-medium text-gray-500 mt-0.5">
                  UPI, Cards & Wallets will be available soon.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Order Summary */}
        {subtotal < 150 && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-accent/5 rounded-[2rem] p-5 border-2 border-accent/20 flex flex-col gap-2 cursor-pointer active:scale-95 transition-all mb-4"
            onClick={() => navigate('/')}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-accent text-white p-2 rounded-xl shadow-large">
                  <Truck size={16} />
                </div>
                <div className="flex flex-col">
                  <span className="text-[10px] font-black text-text-muted uppercase tracking-[0.2em] leading-tight">Free Delivery</span>
                  <span className="text-xs font-black text-accent mt-0.5 uppercase">Shop ₹{150 - subtotal} more to unlock</span>
                </div>
              </div>
              <ChevronRight size={18} className="text-accent opacity-50" />
            </div>
            <div className="w-full bg-accent/10 h-1.5 rounded-full mt-1 overflow-hidden">
              <div className="bg-accent h-full shadow-[0_0_10px_#0C831F]" style={{ width: `${Math.min((subtotal / 150) * 100, 100)}%` }} />
            </div>
          </motion.div>
        )}

        <div className="bg-bg-card rounded-[2.5rem] p-6 sm:p-8 shadow-large border border-border-subtle">
          <div className="flex items-center gap-3 mb-6 sm:mb-8">
            <div className="w-1.5 h-6 bg-primary rounded-full" />
            <h2 className="text-xs font-black text-text-muted uppercase tracking-[0.25em]">Summary</h2>
          </div>
          <div className="space-y-5">
            <AnimatePresence>
              {cart.map((item, idx) => {
                const extrasId = item.selectedExtras?.map(e => e.id).sort().join(',') || 'none';
                const cartItemId = `${item.id}-${item.selectedVariant?.id || 'default'}-${extrasId}`;
                return (
                  <motion.div 
                    key={cartItemId}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    className="flex justify-between items-start"
                  >
                    <div className="flex flex-col flex-1 pr-6">
                      <span className="text-sm font-black text-text-primary uppercase leading-tight tracking-tight">
                        {item.quantity} x {item.id === 'zypto-gold-sub' ? 'ZYPTO GOLD MEMBER' : item.name}
                      </span>
                      {item.selectedVariant && <span className="text-[9px] text-primary uppercase font-black tracking-[0.2em] mt-1">{item.selectedVariant.name}</span>}
                    </div>
                    <span className="font-mono text-sm font-black text-text-primary tracking-tighter">
                      ₹{((item.selectedVariant ? item.selectedVariant.price : item.price) + (item.selectedExtras?.reduce((s, e) => s + e.price, 0) || 0)) * item.quantity}
                    </span>
                  </motion.div>
                );
              })}
            </AnimatePresence>
            
            <div className="h-px bg-border-subtle my-2" />
            
            <div className="space-y-3">
              <div className="flex justify-between text-xs font-medium text-text-secondary uppercase tracking-wider">
                <span>Items Total</span>
                <span className="font-bold text-text-primary">₹{subtotal}</span>
              </div>
              {finalDiscount > 0 && (
                <div className="flex justify-between text-xs font-medium text-green-600 uppercase tracking-wider">
                  <span>Promo Savings</span>
                  <span className="font-bold">-₹{finalDiscount}</span>
                </div>
              )}
              <div className="flex justify-between text-xs font-medium text-text-secondary uppercase tracking-wider">
                <span>Delivery Charge</span>
                <span className="font-bold text-text-primary">₹{deliveryFee}</span>
              </div>
              <div className="flex justify-between text-xs font-medium text-text-secondary uppercase tracking-wider">
                <span>Handling Charge</span>
                <span className="font-bold text-text-primary">₹{handlingFee}</span>
              </div>
              {smallCartFee > 0 && (
                <div className="flex justify-between text-xs font-medium text-text-secondary uppercase tracking-wider">
                  <span>Small Cart Fee</span>
                  <span className="font-bold text-text-primary">₹{smallCartFee}</span>
                </div>
              )}
              {proFee > 0 && (
                <div className="flex justify-between text-xs font-medium text-amber-600 uppercase tracking-wider">
                  <span className="flex items-center gap-1"><Zap size={12} className="fill-current" /> Zypto Pro</span>
                  <span className="font-bold">₹{proFee}</span>
                </div>
              )}
              {donationAmount > 0 && (
                <div className="flex justify-between text-xs font-medium text-pink-600 uppercase tracking-wider">
                  <span className="flex items-center gap-1">💖 App Donation</span>
                  <span className="font-bold">₹{donationAmount}</span>
                </div>
              )}
            </div>

            <div className="pt-6 border-t-2 border-dashed border-border-subtle mt-4">
              <div className="flex justify-between items-end">
                <div className="flex flex-col">
                  <span className="text-[10px] font-black text-text-muted uppercase tracking-[0.2em] mb-1">Total Payable</span>
                  <span className="text-4xl font-black text-primary tracking-tighter leading-none">₹{finalTotal}</span>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="text-[9px] font-black text-text-muted uppercase tracking-widest">Digital Invoice Included</span>
                  <div className="flex items-center gap-1.5 text-text-secondary bg-bg-sub px-3 py-1 rounded-lg border border-border-subtle">
                    <ShieldCheck size={12} className="text-green-500" />
                    <span className="text-[9px] font-black uppercase tracking-widest">SECURE PAYMENT</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Place Order Bar */}
      <div
        className="fixed bottom-0 left-0 right-0 bg-bg-glass backdrop-blur-3xl p-6 border-t border-border-glass z-50 max-w-md mx-auto shadow-large"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))' }}
      >
        <button 
          onClick={handlePlaceOrder}
          disabled={isPlacing}
          className={cn(
            "w-full py-5 rounded-[2.5rem] text-lg font-black shadow-large flex items-center justify-between px-8 transition-all active:scale-[0.97]",
            isPlacing 
              ? 'bg-bg-sub text-text-muted shadow-none cursor-not-allowed opacity-50' 
              : 'bg-accent text-white shadow-accent/30 hover:scale-[1.01]'
          )}
        >
          <div className="flex flex-col items-start">
            <span className={cn(
              "text-[9px] font-black uppercase tracking-[0.25em] mb-0.5",
              isPlacing ? 'text-text-muted' : 'text-white/75'
            )}>Cash on Delivery</span>
            <span className="text-sm font-black uppercase tracking-widest">₹{finalTotal}</span>
          </div>
          <div className="flex items-center gap-2 font-black uppercase tracking-[0.15em] text-[15px]">
            {isPlacing ? 'Placing...' : 'Place Order'} <ChevronRight size={22} strokeWidth={3.5} />
          </div>
        </button>
      </div>
      {/* Leaflet Maps Location Picker Modal */}
      <LocationPickerModal
        isOpen={isMapPickerOpen}
        onClose={() => setIsMapPickerOpen(false)}
        title="Pin Delivery Location"
        initialAddress={address}
        initialCoords={selectedCoords || userLocation}
        onConfirm={(pickedAddress, pickedCoords) => {
          setAddress(pickedAddress);
          setSelectedCoords(pickedCoords);
          toast.success('Delivery pin updated!');
        }}
      />
    </div>
  );
};

export default Checkout;
