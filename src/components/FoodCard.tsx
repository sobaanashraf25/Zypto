import React, { useState, useEffect, memo } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Minus, Heart, Zap, ChevronDown, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { FoodItem, FoodVariant } from '../types';
import { useAppContext } from '../context/AppContext';
import { useProduct } from '../context/ProductContext';
import { cn } from '../lib/utils';
import { getItemShopLabel } from '../lib/shops';
import { getCardImageUrl, normalizeImageUrl } from '../lib/imageQuality';
import FoodDetailModal from './FoodDetailModal';
import { useBackHandler } from '../lib/backHandler';

interface FoodCardProps {
  item: FoodItem;
  horizontal?: boolean;
  compact?: boolean;
}

const FALLBACK_IMG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" fill="none"><rect width="240" height="240" rx="24" fill="#F4F5F7"/><rect x="64" y="72" width="112" height="96" rx="16" fill="#E5E7EB"/><path d="M84 96C84 78 100 64 120 64C140 64 156 78 156 96" stroke="#9CA3AF" stroke-width="10" stroke-linecap="round"/><circle cx="102" cy="114" r="6" fill="#9CA3AF"/><circle cx="138" cy="114" r="6" fill="#9CA3AF"/></svg>'
  );

interface VariantSheetProps {
  item: FoodItem;
  isOpen: boolean;
  onClose: () => void;
  isHindi: boolean;
  cart: any[];
  onAdd: (item: FoodItem, variant?: FoodVariant) => void;
  onUpdateQty: (cartItemId: string, delta: number) => void;
  onOpenDetail: (variantId?: string) => void;
}

const InstamartVariantSheet: React.FC<VariantSheetProps> = ({
  item,
  isOpen,
  onClose,
  isHindi,
  cart,
  onAdd,
  onUpdateQty,
  onOpenDetail,
}) => {
  const [qtyDir, setQtyDir] = useState(1);
  useBackHandler(isOpen, () => {
    onClose();
    return true;
  });

  if (!isOpen) return null;

  const variants = item.variants || [];
  const imgSrc = getCardImageUrl(normalizeImageUrl(item.image)) || normalizeImageUrl(item.image) || FALLBACK_IMG;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[480] flex items-end justify-center bg-black/50 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 360 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-md rounded-t-[28px] overflow-hidden shadow-2xl"
            style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}
          >
            {/* Grab Handle */}
            <div className="pt-2.5 pb-1 flex justify-center">
              <div className="w-10 h-1 rounded-full bg-gray-300" />
            </div>

            {/* Header */}
            <div className="px-4 py-2.5 border-b border-gray-100 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenDetail();
                }}
                className="flex items-center gap-3 min-w-0 text-left flex-1"
              >
                <div className="w-12 h-12 rounded-xl bg-[#F7F7FA] border border-gray-100 p-1.5 shrink-0 overflow-hidden">
                  <img
                    src={imgSrc}
                    alt={item.name}
                    className="w-full h-full object-contain"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      if (e.currentTarget.src !== FALLBACK_IMG) e.currentTarget.src = FALLBACK_IMG;
                    }}
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-gray-900 truncate">{item.name}</p>
                  <p className="text-[11px] font-semibold text-[#FF5200]">
                    {isHindi ? 'पैकेट चुनें · पूरा विवरण देखें' : 'Select pack size · View details'}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close options"
                className="min-w-[40px] min-h-[40px] rounded-full bg-gray-100 flex items-center justify-center text-gray-700 active:scale-90 transition-transform"
              >
                <X size={18} />
              </button>
            </div>

            {/* Variant Rows */}
            <div className="p-4 space-y-2.5 max-h-[55vh] overflow-y-auto">
              {variants.map((v) => {
                const cartId = `${item.id}-${v.id}`;
                const qty =
                  (cart || []).find(
                    (c: any) => `${c.id}-${c.selectedVariant?.id || 'default'}` === cartId
                  )?.quantity || 0;
                const vMrp =
                  v.mrp && v.mrp > v.price
                    ? v.mrp
                    : v.discountPercentage && v.discountPercentage > 0
                    ? Math.round(v.price / (1 - v.discountPercentage / 100))
                    : null;
                const vOff =
                  v.discountPercentage ||
                  (vMrp && vMrp > v.price ? Math.round(((vMrp - v.price) / vMrp) * 100) : 0);

                return (
                  <div
                    key={v.id}
                    className={cn(
                      'flex items-center justify-between gap-3 p-3 rounded-2xl border transition-colors',
                      qty > 0 ? 'border-[#1BA672]/40 bg-[#F4FBF7]' : 'border-gray-100 bg-[#FAFAFC]'
                    )}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-bold text-gray-900">{v.name}</span>
                        {vOff > 0 && (
                          <span className="text-[10px] font-extrabold text-[#FF5200] bg-[#FFF0E8] px-1.5 py-0.5 rounded">
                            {vOff}% OFF
                          </span>
                        )}
                      </div>
                      <div className="flex items-baseline gap-1.5 mt-0.5 tabular-nums">
                        <span className="text-[14px] font-black text-gray-900">₹{v.price}</span>
                        {vMrp && vMrp > v.price && (
                          <span className="text-[11px] text-gray-400 line-through">₹{vMrp}</span>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0">
                      <AnimatePresence mode="wait" initial={false}>
                        {qty > 0 ? (
                          <motion.div
                            key="v-step"
                            initial={{ scale: 0.85, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.85, opacity: 0 }}
                            transition={{ type: 'spring', stiffness: 520, damping: 28 }}
                            className="h-9 flex items-center bg-[#1BA672] text-white rounded-xl overflow-hidden shadow-sm"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setQtyDir(-1);
                                onUpdateQty(cartId, -1);
                              }}
                              aria-label="Remove one"
                              className="w-8 h-full flex items-center justify-center active:bg-black/15"
                            >
                              <Minus size={13} strokeWidth={3} />
                            </button>
                            <motion.span
                              key={qty}
                              initial={{ y: qtyDir > 0 ? 8 : -8, opacity: 0 }}
                              animate={{ y: 0, opacity: 1 }}
                              transition={{ duration: 0.14 }}
                              className="min-w-[22px] text-center text-xs font-extrabold tabular-nums"
                            >
                              {qty}
                            </motion.span>
                            <button
                              type="button"
                              onClick={() => {
                                setQtyDir(1);
                                onUpdateQty(cartId, 1);
                              }}
                              aria-label="Add one"
                              className="w-8 h-full flex items-center justify-center active:bg-black/15"
                            >
                              <Plus size={13} strokeWidth={3} />
                            </button>
                          </motion.div>
                        ) : (
                          <motion.button
                            key="v-add"
                            type="button"
                            whileTap={{ scale: 0.94 }}
                            onClick={() => {
                              setQtyDir(1);
                              onAdd(item, v);
                            }}
                            className="h-9 px-5 rounded-xl bg-white border border-[#D4E7DE] text-[#1BA672] text-xs font-black tracking-wide shadow-xs"
                          >
                            {isHindi ? 'जोड़ें' : 'ADD'}
                          </motion.button>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};

const FoodCard: React.FC<FoodCardProps> = memo(({ item, horizontal = false, compact = false }) => {
  const { cart, shops, language, addToCart, updateCartItemQuantity, isFavorite, toggleFavorite } = useAppContext();
  const { shopSettings } = useProduct();
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isVariantSheetOpen, setIsVariantSheetOpen] = useState(false);
  const [detailVariantId, setDetailVariantId] = useState<string | undefined>(undefined);
  const [useRawFallback, setUseRawFallback] = useState(false);
  const [qtyDir, setQtyDir] = useState(1);
  const isHindi = language === 'hindi';
  const fav = isFavorite ? isFavorite(item.id) : false;

  const normalizedRawImg = normalizeImageUrl(item.image) || FALLBACK_IMG;

  useEffect(() => {
    setUseRawFallback(false);
  }, [normalizedRawImg]);

  if (item.stock === 0) {
    return null;
  }

  const cartItems = cart.filter((i: any) => i.id === item.id);
  const totalQuantity = cartItems.reduce((sum: number, i: any) => sum + i.quantity, 0);

  const defaultVariant = item.variants && item.variants.length > 0 ? item.variants[0] : undefined;
  const hasMultipleVariants = (item.variants?.length || 0) > 1;
  const primaryCartItem = cartItems[0];
  const primaryCartItemId = primaryCartItem
    ? `${primaryCartItem.id}-${primaryCartItem.selectedVariant?.id || 'default'}`
    : `${item.id}-${defaultVariant?.id || 'default'}`;

  const shopLabel = getItemShopLabel(item, shops || []);
  const isAvailable = item.available !== false && (item.stock === undefined || item.stock > 0);
  const displayImg = useRawFallback ? normalizedRawImg : getCardImageUrl(normalizedRawImg) || normalizedRawImg;
  const etaLabel = (shopSettings?.preparationTime || '15 mins').toUpperCase();

  const effectivePrice = defaultVariant ? defaultVariant.price : item.price;
  const mrpPrice =
    defaultVariant?.mrp && defaultVariant.mrp > effectivePrice
      ? defaultVariant.mrp
      : item.discountPercentage && item.discountPercentage > 0
      ? Math.round(effectivePrice / (1 - item.discountPercentage / 100))
      : null;
  const discountPct =
    defaultVariant?.discountPercentage ||
    (mrpPrice && mrpPrice > effectivePrice
      ? Math.round(((mrpPrice - effectivePrice) / mrpPrice) * 100)
      : item.discountPercentage || 0);

  const handleAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (hasMultipleVariants) {
      setIsVariantSheetOpen(true);
      return;
    }
    setQtyDir(1);
    addToCart(item, defaultVariant);
  };

  const handleIncrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (hasMultipleVariants && cartItems.length > 1) {
      setIsVariantSheetOpen(true);
      return;
    }
    setQtyDir(1);
    updateCartItemQuantity(primaryCartItemId, 1);
  };

  const handleDecrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (cartItems.length > 1) {
      setIsVariantSheetOpen(true);
    } else {
      setQtyDir(-1);
      updateCartItemQuantity(primaryCartItemId, -1);
    }
  };

  return (
    <>
      <motion.div
        whileTap={{ scale: 0.98 }}
        onClick={() => {
          setDetailVariantId(undefined);
          setIsDetailOpen(true);
        }}
        className={cn(
          'bg-white border border-[#ECEEF2] rounded-[18px] overflow-hidden flex relative transition-shadow hover:shadow-md cursor-pointer group h-full',
          horizontal ? 'flex-row min-h-[112px]' : 'flex-col',
          totalQuantity > 0 && 'border-[#1BA672]/45 shadow-sm'
        )}
      >
        {/* Crisp Instamart Image Box */}
        <div
          className={cn(
            'relative bg-[#F7F7FA] flex items-center justify-center overflow-hidden shrink-0',
            horizontal
              ? 'w-24 h-full p-2 border-r border-[#ECEEF2]'
              : 'aspect-square w-full p-2'
          )}
        >
          <img
            src={displayImg}
            alt={item.name}
            decoding="async"
            className={cn(
              'w-full h-full object-contain rounded-xl transition-transform duration-200 group-hover:scale-105',
              !isAvailable && 'grayscale opacity-40'
            )}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={(e) => {
              const target = e.currentTarget;
              if (!useRawFallback && normalizedRawImg !== displayImg) {
                setUseRawFallback(true);
              } else if (target.src !== FALLBACK_IMG) {
                target.src = FALLBACK_IMG;
              }
            }}
          />

          {/* Instamart Top-Left Discount Ribbon */}
          {discountPct > 0 && isAvailable && (
            <div className="absolute top-1.5 left-1.5 bg-[#FF5200] text-white text-[9px] font-black leading-none px-1.5 py-1 rounded-md shadow-sm tracking-wide">
              {discountPct}% OFF
            </div>
          )}

          {/* Quick Favorite Heart Button */}
          {toggleFavorite && !horizontal && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.72 }}
              onClick={(e) => {
                e.stopPropagation();
                toggleFavorite(item.id);
              }}
              aria-label={fav ? 'Remove from favorites' : 'Add to favorites'}
              className="absolute top-1.5 right-1.5 z-10 w-8 h-8 rounded-full bg-white/95 backdrop-blur-sm shadow-xs flex items-center justify-center border border-black/5"
            >
              <motion.span
                key={fav ? 'liked' : 'unliked'}
                initial={{ scale: 0.6 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 520, damping: 18 }}
                className="flex items-center justify-center"
              >
                <Heart
                  size={14}
                  className={cn(
                    'transition-colors',
                    fav ? 'fill-[#FF5200] text-[#FF5200]' : 'text-gray-500'
                  )}
                />
              </motion.span>
            </motion.button>
          )}

          {!isAvailable && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/75">
              <span className="text-[10px] font-bold text-text-secondary border border-border-strong bg-white px-2 py-0.5 rounded-md">
                {isHindi ? 'खत्म' : 'Out of Stock'}
              </span>
            </div>
          )}
        </div>

        {/* Details & Instamart Action */}
        <div className={cn('flex-1 flex flex-col justify-between min-w-0', compact ? 'p-2 gap-1.5' : 'p-2.5 gap-2')}>
          <div className="min-w-0 space-y-1">
            {/* Compact ETA Line */}
            <div className="flex items-center gap-1 text-[#4B5563]">
              <Zap size={9.5} className="text-[#1BA672] fill-[#1BA672] shrink-0" />
              <span className="text-[9px] font-extrabold tracking-wide leading-none truncate">
                {etaLabel}
              </span>
            </div>

            <h3
              className={cn(
                'font-bold text-[#1A1C21] leading-[1.28] line-clamp-2 min-h-[2.56em]',
                compact ? 'text-[12px]' : 'text-[13px]'
              )}
            >
              {item.name}
            </h3>

            {hasMultipleVariants ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsVariantSheetOpen(true);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4B5563] hover:text-[#1A1C21] max-w-full"
              >
                <span className="truncate">{defaultVariant?.name || item.unit || '1 pc'}</span>
                <ChevronDown size={11} className="shrink-0 text-gray-500" />
              </button>
            ) : (
              <div className="flex items-center gap-1 text-[11px] font-medium text-[#6B7280] truncate">
                <span className="truncate">{item.unit || '1 pc'}</span>
                {shopLabel && !compact && (
                  <span className="truncate opacity-80">· {shopLabel}</span>
                )}
              </div>
            )}
          </div>

          <div className="flex items-end justify-between gap-1.5 mt-auto pt-1">
            <div className="flex flex-col leading-tight min-w-0">
              <span className={cn('font-black text-[#1A1C21] tabular-nums', compact ? 'text-[12.5px]' : 'text-[14px]')}>
                ₹{effectivePrice}
              </span>
              {mrpPrice && mrpPrice > effectivePrice && (
                <span className="text-[10px] font-medium text-[#9CA3AF] line-through tabular-nums mt-0.5">
                  ₹{mrpPrice}
                </span>
              )}
            </div>

            {isAvailable && (
              <div onClick={(e) => e.stopPropagation()} className="shrink-0 flex flex-col items-center">
                <AnimatePresence mode="wait" initial={false}>
                  {totalQuantity > 0 ? (
                    <motion.div
                      key="stepper"
                      initial={{ scale: 0.82, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.82, opacity: 0 }}
                      transition={{ type: 'spring', stiffness: 520, damping: 28 }}
                      className={cn(
                        'flex items-center bg-[#1BA672] text-white rounded-xl overflow-hidden shadow-sm shadow-[#1BA672]/25',
                        compact ? 'h-7' : 'h-8'
                      )}
                    >
                      <button
                        type="button"
                        onClick={handleDecrement}
                        aria-label="Remove one"
                        className="w-6.5 h-full flex items-center justify-center active:bg-black/15"
                      >
                        <Minus size={12} strokeWidth={3} />
                      </button>
                      <motion.span
                        key={totalQuantity}
                        initial={{ y: qtyDir > 0 ? 8 : -8, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ duration: 0.14 }}
                        className="min-w-[18px] text-center text-[11px] font-black tabular-nums"
                      >
                        {totalQuantity}
                      </motion.span>
                      <button
                        type="button"
                        onClick={handleIncrement}
                        aria-label="Add one"
                        className="w-6.5 h-full flex items-center justify-center active:bg-black/15"
                      >
                        <Plus size={12} strokeWidth={3} />
                      </button>
                    </motion.div>
                  ) : (
                    <motion.button
                      key="add-btn"
                      type="button"
                      initial={{ scale: 0.88, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.88, opacity: 0 }}
                      whileTap={{ scale: 0.92 }}
                      transition={{ type: 'spring', stiffness: 520, damping: 28 }}
                      onClick={handleAdd}
                      className={cn(
                        'bg-white hover:bg-[#F4FBF7] text-[#1BA672] border border-[#D4E7DE] rounded-xl flex flex-col items-center justify-center leading-none shadow-xs',
                        hasMultipleVariants ? 'px-2.5 py-1 min-w-[60px]' : compact ? 'h-7 px-3' : 'h-8 px-3.5'
                      )}
                    >
                      <span className="text-[11px] font-black uppercase tracking-wide">
                        {isHindi ? 'जोड़ें' : 'ADD'}
                      </span>
                      {hasMultipleVariants && (
                        <span className="text-[8px] font-semibold text-[#6B7280] mt-0.5 whitespace-nowrap">
                          {item.variants!.length} {isHindi ? 'ऑप्शन' : 'options'}
                        </span>
                      )}
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>
      </motion.div>

      <InstamartVariantSheet
        item={item}
        isOpen={isVariantSheetOpen}
        onClose={() => setIsVariantSheetOpen(false)}
        isHindi={isHindi}
        cart={cart}
        onAdd={addToCart}
        onUpdateQty={updateCartItemQuantity}
        onOpenDetail={(variantId) => {
          setDetailVariantId(variantId);
          setIsDetailOpen(true);
        }}
      />

      <FoodDetailModal
        item={item}
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        initialVariantId={detailVariantId}
      />
    </>
  );
});

export default FoodCard;
