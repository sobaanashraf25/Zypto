import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useProduct } from '../context/ProductContext';
import { ArrowLeft, Trash2, Plus, Minus, ChevronRight, ChevronLeft, ShoppingBag, ShieldCheck, Info, MapPin, MessageSquare, Tag, X, Star, Zap, Clock, Truck, CheckCircle2 } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { motion, AnimatePresence } from 'motion/react';
import { calculateDistance, ZYPTO_STORE_COORDS } from '../lib/distance';
import { toast } from 'sonner';
import { cn } from '../lib/utils';
import FoodDetailModal from '../components/FoodDetailModal';
import FoodCard from '../components/FoodCard';
import PageTutorial from '../components/PageTutorial';
import { getCardImageUrl, normalizeImageUrl } from '../lib/imageQuality';
import { calculateOrderBill } from '../lib/pricing';

const Cart: React.FC = () => {
  const { shopSettings } = useProduct();
  const { cart, updateCartItemQuantity, removeFromCart, clearCart, subtotal, savings, recommendations } = useCart();
  const { profile, userLocation, hasGoldSubscription } = useAppContext();
  const navigate = useNavigate();
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null);
  const [couponError, setCouponError] = useState('');
  const [distance, setDistance] = useState(0);
  const [donationAmount, setDonationAmount] = useState<number>(0);

  useEffect(() => {
    if (userLocation) {
      const dist = calculateDistance(
        userLocation.lat,
        userLocation.lng,
        ZYPTO_STORE_COORDS.lat,
        ZYPTO_STORE_COORDS.lng
      );
      // If the user is far away, we still want to show them a Sherghati-local experience
      // Cap the distance at 5km for display purposes as per user request "all is in sherghati"
      setDistance(dist > 10 ? 1 : Math.max(1, Math.round(dist)));
    } else {
      setDistance(1); // default 1 km
    }
  }, [userLocation, shopSettings]);

  const [selectedProduct, setSelectedProduct] = useState<any | null>(null);
  const [isProAdded, setIsProAdded] = useState(false);

  // Single source of truth: every Admin-configured fee, threshold, COD charge, and tax
  const rawDiscount = appliedCoupon
    ? appliedCoupon.discountType === 'percentage'
      ? Math.round(subtotal * (appliedCoupon.discountValue / 100))
      : appliedCoupon.discountValue
    : 0;

  const bill = calculateOrderBill({
    subtotal,
    discount: rawDiscount,
    hasPro: hasGoldSubscription,
    isProAdded,
    donationAmount,
    paymentMethod: 'COD',
    shopSettings,
  });

  const {
    discount,
    deliveryFeeConfig,
    deliveryThreshold,
    deliveryFee,
    handlingFee,
    platformFee,
    packagingFee,
    surgeFee,
    rainFee,
    convenienceFee,
    codCharge,
    taxPercentage,
    taxAmount,
    smallCartFee,
    proFee,
    minOrderAmount,
    total,
  } = bill;
  const hasPro = hasGoldSubscription || isProAdded;
  const etaLabel = shopSettings?.preparationTime || '15 mins';

  if (cart.length === 0) {
    return (
      <div className="min-h-[calc(100dvh-110px)] flex flex-col bg-white max-w-md mx-auto pb-36">
        {/* Compact Empty State Hero — keeps Start Shopping clearly visible on every mobile screen */}
        <div className="flex flex-col items-center text-center px-6 pt-8 pb-6">
          <div className="w-36 h-36 mb-4 relative">
            <motion.div
              animate={{ y: [0, -6, 0] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
              className="w-full h-full"
            >
              <img
                src="https://cdn-icons-png.flaticon.com/512/11329/11329060.png"
                alt="Empty Cart"
                className="w-full h-full object-contain opacity-90"
              />
            </motion.div>
          </div>

          <h2 className="text-xl font-extrabold text-text-primary tracking-tight">
            Your cart is empty
          </h2>
          <p className="text-sm font-medium text-text-secondary mt-1.5 max-w-[260px] leading-snug">
            Looks like you haven't added anything to your cart yet.
          </p>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="mt-5 w-full max-w-[280px] min-h-[48px] bg-[#0C831F] hover:bg-[#096B18] text-white px-8 py-3.5 rounded-xl font-bold shadow-md shadow-[#0C831F]/25 active:scale-[0.98] transition-all text-sm uppercase tracking-wider cursor-pointer"
          >
            Start Shopping
          </button>
        </div>

        {/* Recommendations below the CTA */}
        {recommendations.length > 0 && (
          <div className="w-full text-left px-4 pt-5 border-t border-border-subtle/70">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[13px] font-bold text-text-primary">
                Recommended for you
              </h3>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="text-xs font-semibold text-[#0C831F]"
              >
                See all
              </button>
            </div>
            <div className="flex gap-2.5 overflow-x-auto pb-2 hide-scrollbar -mx-4 px-4">
              {recommendations.map((item) => (
                <div key={item.id} className="w-[146px] shrink-0">
                  <FoodCard item={item} compact />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="bg-bg-sub min-h-screen pb-40 max-w-md mx-auto relative overflow-x-clip">
      {/* Header */}
      <div className="bg-white px-4 py-4 flex flex-col gap-4 sticky top-0 z-50 border-b border-border-subtle shadow-sm">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="p-2 hover:bg-gray-100 rounded-full transition-colors">
            <ChevronLeft size={24} />
          </button>
          <div className="flex flex-col">
            <h1 className="text-base font-black uppercase tracking-tight text-gray-900 leading-none">Checkout</h1>
            <span className="text-[10px] font-bold text-gray-400 mt-1 uppercase tracking-widest">{cart.length} Items</span>
          </div>
        </div>
        
        {/* Delivery Address Bar */}
        <div 
          onClick={() => navigate('/profile')}
          className="flex items-center justify-between bg-gray-50 p-3 rounded-2xl border border-gray-100 group cursor-pointer hover:border-primary/20 transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="bg-primary/10 p-2 rounded-xl text-primary">
              <MapPin size={18} />
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Delivering to {profile?.name || 'Home'}</span>
              <p className="text-xs font-bold text-gray-900 truncate max-w-[200px] italic underline decoration-primary/30">
                {profile?.address || 'Set your delivery address'}
              </p>
            </div>
          </div>
          <button className="text-[10px] font-black text-primary uppercase tracking-widest px-3 py-1.5 bg-white rounded-lg shadow-sm">Change</button>
        </div>
      </div>

      <div className="p-3 space-y-4">
        {/* Delivery Time Banner */}
        <div className="bg-white rounded-[2rem] p-5 flex items-center justify-between border border-border-subtle shadow-sm relative overflow-hidden group">
          <div className="absolute right-0 top-0 bottom-0 w-24 bg-gradient-to-l from-primary/5 to-transparent" />
          <div className="flex items-center gap-4 relative z-10">
            <div className="bg-black p-3 rounded-2xl">
              <Clock size={20} className="text-white" />
            </div>
            <div>
              <h3 className="text-sm font-black text-gray-900 uppercase tracking-tight">Delivery in {etaLabel}</h3>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">Shipment 1 of 1</p>
            </div>
          </div>
          <Zap size={20} className="text-primary fill-primary animate-pulse" />
        </div>

        {/* Free Delivery Banner */}
        {!hasPro && deliveryThreshold > 0 && subtotal < deliveryThreshold && (
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-[2rem] p-5 border border-blue-100 shadow-sm relative overflow-hidden">
            <div className="absolute -right-4 -top-4 w-24 h-24 bg-blue-500/10 rounded-full blur-xl" />
            <div className="flex items-start gap-4 relative z-10">
               <div className="bg-white p-2.5 rounded-2xl shadow-sm border border-blue-100">
                 <Truck size={24} className="text-blue-600" />
               </div>
               <div className="flex flex-col flex-1">
                 <h3 className="text-sm font-black text-gray-900 uppercase tracking-tight leading-none mb-1">Unlock Free Delivery</h3>
                 <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest mt-0.5">
                   Add items worth <span className="text-blue-600">₹{Math.ceil(deliveryThreshold - subtotal)}</span> more
                 </p>
                 <div className="w-full bg-blue-100 h-1.5 rounded-full mt-3 overflow-hidden">
                    <div className="bg-blue-600 h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, (subtotal / deliveryThreshold) * 100)}%` }} />
                 </div>
               </div>
            </div>
          </div>
        )}

        {/* Cart Items */}
        <div className="bg-white rounded-xl p-4 shadow-sm space-y-4">
          {cart.map((item) => {
            const cartItemId = `${item.id}-${item.selectedVariant?.id || 'default'}`;
            return (
              <div key={cartItemId} className="flex gap-3">
                <img
                  src={getCardImageUrl(normalizeImageUrl(item.image)) || item.image}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const fallback = 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=480&q=85';
                    if (e.currentTarget.src !== fallback) e.currentTarget.src = fallback;
                  }}
                  className="w-16 h-16 object-contain rounded-lg border border-border-subtle bg-[#F5F7FA] p-1"
                />
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-black text-gray-900 truncate uppercase tracking-tight">{item.name}</h4>
                  <div className="flex flex-col gap-0.5 mt-1">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest leading-none">
                      {item.selectedVariant ? item.selectedVariant.name : (item.unit || '1 unit')}
                    </span>
                    {item.selectedExtras && item.selectedExtras.length > 0 && (
                      <span className="text-[9px] text-primary font-black uppercase tracking-tighter">
                        + {item.selectedExtras.map(e => e.name).join(', ')}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-sm font-black text-gray-900">
                      ₹{(item.selectedVariant ? item.selectedVariant.price : item.price) + (item.selectedExtras?.reduce((s, e) => s + e.price, 0) || 0)}
                    </span>
                    {item.discountPercentage && (
                      <span className="text-[10px] font-bold text-green-600 uppercase tracking-widest bg-green-50 px-1.5 py-0.5 rounded-md">
                        Saved ₹{Math.round((item.price / (1 - item.discountPercentage / 100)) - item.price)}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 bg-accent text-white rounded-lg h-fit px-2 py-1">
                  <button onClick={() => updateCartItemQuantity(cartItemId, -1)}><Minus size={14} /></button>
                  <span className="text-xs font-bold">{item.quantity}</span>
                  <button onClick={() => updateCartItemQuantity(cartItemId, 1)}><Plus size={14} /></button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Recommendations Section */}
        {recommendations.length > 0 && (
          <div className="bg-white rounded-xl p-4 shadow-sm">
            <h3 className="text-xs font-black uppercase tracking-widest text-text-muted mb-4">Recommended for you</h3>
            <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide">
              {recommendations.map(item => (
                <div key={item.id} className="min-w-[150px] max-w-[150px]">
                  <FoodCard item={item} />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Zypto Pro Section */}
        {!hasGoldSubscription && (
          <div className="bg-gradient-to-r from-amber-50 to-[#FCF4E0] rounded-2xl p-4 shadow-sm border border-amber-200/50 relative overflow-hidden">
            <div className="absolute right-0 top-0 w-32 h-32 bg-amber-200/20 rounded-full blur-2xl -translate-y-1/2 translate-x-1/4" />
            <div className="relative z-10 flex items-start gap-4">
              <div className="bg-gradient-to-br from-amber-400 to-amber-600 w-10 h-10 rounded-full flex items-center justify-center shrink-0 shadow-lg shadow-amber-500/30">
                <Zap size={20} className="text-white fill-white" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="text-sm font-black text-amber-900 tracking-tight">ZYPTO PRO</h3>
                  <button 
                    onClick={() => setIsProAdded(!isProAdded)}
                    className={cn(
                      "text-[10px] font-black uppercase tracking-widest px-4 py-2 rounded-xl transition-all shadow-sm active:scale-95",
                      isProAdded 
                        ? 'bg-amber-100 text-amber-800 border border-amber-200' 
                        : 'bg-amber-500 text-white shadow-amber-500/20'
                    )}
                  >
                    {isProAdded ? 'Remove' : 'Add @ ₹49'}
                  </button>
                </div>
                <p className="text-xs font-bold text-amber-800/80 leading-snug mb-2 pr-12">
                  Get <span className="font-black text-amber-900">FREE DELIVERY</span> on all orders and exclusive perks for 1 month!
                </p>
                {isProAdded && subtotal < 150 && (
                  <div className="bg-white/60 rounded-lg p-2 flex items-center gap-2 mt-2">
                    <CheckCircle2 size={14} className="text-green-600" />
                    <span className="text-[10px] font-black text-green-700 uppercase tracking-widest">
                      Saved ₹15 on this order
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Donation Section */}
        {shopSettings?.enableDonation && (
          <div className="bg-gradient-to-br from-pink-50 to-rose-50 rounded-[24px] p-5 border border-pink-100 relative overflow-hidden">
             <div className="absolute top-0 right-0 w-32 h-32 bg-pink-300/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
             <div className="relative z-10">
               <div className="flex items-center justify-between mb-4">
                 <div className="flex flex-col">
                   <h3 className="text-sm font-black text-pink-950 uppercase tracking-tight flex items-center gap-2">
                     <span className="text-lg">💖</span> Support Our App
                   </h3>
                   <span className="text-[10px] text-pink-800/80 font-bold tracking-wide uppercase mt-0.5">Top donations appear on home!</span>
                 </div>
               </div>
               
               <div className="flex flex-wrap gap-2 mb-3">
                 {[10, 20, 50, 100].map(amt => (
                   <button
                     key={amt}
                     onClick={() => setDonationAmount(donationAmount === amt ? 0 : amt)}
                     className={cn(
                       "flex-1 py-2.5 rounded-xl text-xs font-black transition-all border outline-none",
                       donationAmount === amt 
                         ? "bg-pink-500 text-white border-pink-500 shadow-md shadow-pink-500/20" 
                         : "bg-white text-pink-700 border-pink-200 hover:bg-pink-100"
                     )}
                   >
                     ₹{amt}
                   </button>
                 ))}
               </div>
               
               <div className="flex items-center gap-2 bg-white rounded-xl p-1 border border-pink-200 focus-within:border-pink-400 focus-within:ring-2 ring-pink-100 transition-all">
                 <span className="text-pink-400 font-bold pl-3">₹</span>
                 <input 
                   type="number"
                   value={donationAmount || ''}
                   onChange={(e) => setDonationAmount(Math.max(0, parseInt(e.target.value) || 0))}
                   placeholder="Enter custom amount"
                   className="w-full bg-transparent text-sm font-bold text-pink-950 py-2 outline-none placeholder:text-pink-300"
                 />
                 {donationAmount > 0 && (
                   <button 
                     onClick={() => setDonationAmount(0)}
                     className="p-2 text-pink-400 hover:text-pink-600 active:scale-90"
                   >
                     <X size={16} />
                   </button>
                 )}
               </div>
             </div>
          </div>
        )}

        {/* Bill Details */}
        <div className="bg-white rounded-xl p-4 shadow-sm space-y-3">
          <h3 className="text-sm font-bold mb-1">Bill Summary</h3>
          <div className="flex justify-between text-xs">
            <span className="text-text-muted">Item total</span>
            <span>₹{subtotal}</span>
          </div>
          <div className="flex justify-between text-xs items-center">
            <div className="flex items-center gap-1">
              <span className="text-text-muted">Delivery charge</span>
              <Info size={12} className="text-text-muted" />
            </div>
            {deliveryFee === 0 ? (
              <div className="flex items-center gap-2">
                {deliveryFeeConfig > 0 && (
                  <span className="text-text-muted line-through text-[10px]">₹{deliveryFeeConfig}</span>
                )}
                <span className="text-[#0C831F] font-black bg-emerald-50 px-2 py-0.5 rounded text-[10px] uppercase tracking-widest">FREE</span>
              </div>
            ) : (
              <span className="tabular-nums">₹{deliveryFee}</span>
            )}
          </div>
          {handlingFee > 0 && (
            <div className="flex justify-between text-xs">
              <span className="text-text-muted">Handling charge</span>
              <span className="tabular-nums">₹{handlingFee}</span>
            </div>
          )}
          {platformFee > 0 && (
            <div className="flex justify-between text-xs">
              <span className="text-text-muted">Platform fee</span>
              <span className="tabular-nums">₹{platformFee}</span>
            </div>
          )}
          {packagingFee > 0 && (
            <div className="flex justify-between text-xs">
              <span className="text-text-muted">Packaging charge</span>
              <span className="tabular-nums">₹{packagingFee}</span>
            </div>
          )}
          {surgeFee > 0 && (
            <div className="flex justify-between text-xs">
              <span className="text-text-muted">Surge fee</span>
              <span className="tabular-nums">₹{surgeFee}</span>
            </div>
          )}
          {rainFee > 0 && (
            <div className="flex justify-between text-xs">
              <span className="text-text-muted">Rain fee</span>
              <span className="tabular-nums">₹{rainFee}</span>
            </div>
          )}
          {convenienceFee > 0 && (
            <div className="flex justify-between text-xs">
              <span className="text-text-muted">Convenience fee</span>
              <span className="tabular-nums">₹{convenienceFee}</span>
            </div>
          )}
          {codCharge > 0 && (
            <div className="flex justify-between text-xs">
              <span className="text-text-muted">Cash on delivery fee</span>
              <span className="tabular-nums">₹{codCharge}</span>
            </div>
          )}
          {taxAmount > 0 && (
            <div className="flex justify-between text-xs">
              <span className="text-text-muted">Taxes ({taxPercentage}%)</span>
              <span className="tabular-nums">₹{taxAmount.toFixed(2)}</span>
            </div>
          )}
          {smallCartFee > 0 && (
            <div className="flex justify-between text-xs">
              <span className="text-text-muted">Small cart fee</span>
              <span className="tabular-nums">₹{smallCartFee}</span>
            </div>
          )}
          {proFee > 0 && (
            <div className="flex justify-between text-xs">
              <span className="text-amber-600 font-bold flex items-center gap-1"><Zap size={10} className="fill-current" /> Zypto Pro (1 Month)</span>
              <span className="font-bold text-amber-600 tabular-nums">₹{proFee}</span>
            </div>
          )}
          {donationAmount > 0 && (
            <div className="flex justify-between text-xs">
              <span className="text-pink-600 font-bold flex items-center gap-1">App Donation</span>
              <span className="font-bold text-pink-600 tabular-nums">₹{donationAmount}</span>
            </div>
          )}
          {discount > 0 && (
            <div className="flex justify-between text-xs text-[#0C831F] font-semibold">
              <span>Coupon discount</span>
              <span className="tabular-nums">-₹{discount}</span>
            </div>
          )}
          <div className="flex justify-between text-sm font-bold pt-2 border-t border-border-subtle">
            <span>Bill total</span>
            <span className="tabular-nums">₹{total}</span>
          </div>
        </div>

        {/* Cancellation Policy */}
        <div className="bg-white rounded-xl p-4 shadow-sm flex items-start gap-3">
          <Info size={16} className="text-text-muted shrink-0" />
          <div className="text-[10px] text-text-muted leading-tight">
            <p className="font-bold text-text-primary mb-1">Cancellation Policy</p>
            Orders cannot be cancelled once packed for delivery. In case of unexpected delays, a refund will be provided, if applicable.
          </div>
        </div>
        
        <PageTutorial pageName="cart" />
      </div>

      {/* Footer Payment Bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white p-4 border-t border-border-subtle max-w-md mx-auto z-[100] shadow-2xl">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-bg-sub rounded-lg flex items-center justify-center">
              <img src="https://cdn-icons-png.flaticon.com/512/179/179457.png" className="w-6 h-6 object-contain" alt="Pay" />
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-bold uppercase">Cash on Delivery</span>
              <span className="text-[10px] text-amber-700 font-bold">Online Payment Coming Soon</span>
            </div>
          </div>
          <button 
            onClick={() => {
              if (subtotal < minOrderAmount) {
                toast.error(`Minimum order amount is ₹${minOrderAmount}. Please add more items.`);
                return;
              }
              navigate('/checkout', { 
                state: { subtotal, discount, deliveryFee, handlingFee, smallCartFee, proFee, platformFee, packagingFee, surgeFee, rainFee, convenienceFee, codCharge, taxPercentage, taxAmount, isProAdded, distance, donationAmount, total } 
              });
            }}
            className={cn(
              "flex-1 py-3 rounded-xl flex items-center justify-between px-6 shadow-lg transition-all",
              subtotal < minOrderAmount 
                ? "bg-gray-200 text-gray-500 shadow-none cursor-not-allowed" 
                : "bg-accent text-white shadow-accent/20 active:scale-[0.98]"
            )}
          >
            <div className="flex flex-col items-start leading-tight">
              <span className="text-sm font-black">₹{total}</span>
              <span className="text-[10px] font-bold opacity-80 uppercase">TOTAL</span>
            </div>
            <div className="flex items-center gap-1 font-bold">
              {subtotal < minOrderAmount ? `Add ₹${minOrderAmount - subtotal} more` : 'Proceed to pay'} <ChevronRight size={18} strokeWidth={3} />
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};

export default Cart;
