import React, { useState, useEffect, memo } from 'react';
import { Plus, Minus, Clock } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { FoodItem } from '../types';
import { useAppContext } from '../context/AppContext';
import { useProduct } from '../context/ProductContext';
import { toast } from 'sonner';
import { cn } from '../lib/utils';
import { getItemShopLabel } from '../lib/shops';
import { getCardImageUrl, normalizeImageUrl } from '../lib/imageQuality';
import FoodDetailModal from './FoodDetailModal';

interface FoodCardProps {
  item: FoodItem;
  horizontal?: boolean;
  compact?: boolean;
}

const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=960&q=88';

const FoodCard: React.FC<FoodCardProps> = memo(({ item, horizontal = false, compact = false }) => {
  const { cart, shops, language, addToCart, updateCartItemQuantity } = useAppContext();
  const { shopSettings } = useProduct();
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [useRawFallback, setUseRawFallback] = useState(false);
  const isHindi = language === 'hindi';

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

  const mrpPrice =
    item.discountPercentage && item.discountPercentage > 0
      ? Math.round(item.price / (1 - item.discountPercentage / 100))
      : null;

  const handleAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    addToCart(item, defaultVariant);
  };

  const handleIncrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    updateCartItemQuantity(primaryCartItemId, 1);
  };

  const handleDecrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (cartItems.length > 1) {
      toast.info(isHindi ? 'कार्ट में मात्रा बदलें' : 'Please change quantity in cart');
    } else {
      updateCartItemQuantity(primaryCartItemId, -1);
    }
  };

  return (
    <>
      <motion.div
        whileTap={{ scale: 0.985 }}
        onClick={() => setIsDetailOpen(true)}
        className={cn(
          'bg-white border border-[#EAECEF] rounded-2xl overflow-hidden flex relative transition-shadow hover:shadow-md cursor-pointer group h-full',
          horizontal ? 'flex-row min-h-[112px]' : 'flex-col',
          totalQuantity > 0 && 'border-[#0C831F]/45 shadow-sm'
        )}
      >
        {/* Crisp Image Frame */}
        <div
          className={cn(
            'relative bg-[#F5F7FA] flex items-center justify-center overflow-hidden shrink-0',
            horizontal
              ? 'w-24 h-full p-2 border-r border-[#EAECEF]'
              : 'aspect-square w-full p-1.5'
          )}
        >
          <img
            src={displayImg}
            alt={item.name}
            decoding="async"
            className={cn(
              'w-full h-full object-contain rounded-xl transition-transform duration-300 group-hover:scale-105',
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

          {/* Blinkit Top-Left Blue Discount Ribbon */}
          {item.discountPercentage && item.discountPercentage > 0 && isAvailable && (
            <div className="absolute top-0 left-2 bg-[#2563EB] text-white text-[9px] font-extrabold leading-[1.05] px-1.5 pt-1 pb-1.5 rounded-b-md text-center shadow-sm">
              <span className="block">{item.discountPercentage}%</span>
              <span className="block text-[8px] font-bold tracking-wide">OFF</span>
            </div>
          )}

          {!isAvailable && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/75">
              <span className="text-[10px] font-bold text-text-secondary border border-border-strong bg-white px-2 py-0.5 rounded-md">
                {isHindi ? 'खत्म' : 'Out of Stock'}
              </span>
            </div>
          )}
        </div>

        {/* Details & CTA */}
        <div className={cn('flex-1 flex flex-col justify-between min-w-0', compact ? 'p-2 gap-1.5' : 'p-2.5 gap-2')}>
          <div className="min-w-0 space-y-1">
            {/* ETA Chip */}
            <div className="inline-flex items-center gap-1 bg-[#F3F4F6] text-[#374151] px-1.5 py-0.5 rounded-md w-fit max-w-full">
              <Clock size={9} strokeWidth={2.5} className="shrink-0" />
              <span className="text-[8.5px] font-extrabold tracking-wide leading-none truncate">
                {etaLabel}
              </span>
            </div>

            <h3
              className={cn(
                'font-bold text-[#1F1F1F] leading-[1.28] line-clamp-2 min-h-[2.56em]',
                compact ? 'text-[12px]' : 'text-[13px]'
              )}
            >
              {item.name}
            </h3>

            <div className="flex items-center gap-1 text-[11px] font-medium text-[#6B7280] truncate">
              <span className="truncate">{item.unit || '1 pc'}</span>
              {shopLabel && !compact && (
                <span className="truncate opacity-80">· {shopLabel}</span>
              )}
            </div>
          </div>

          <div className="flex items-end justify-between gap-1.5 mt-auto pt-1">
            <div className="flex flex-col leading-tight min-w-0">
              <span className={cn('font-extrabold text-[#1F1F1F] tabular-nums', compact ? 'text-[12.5px]' : 'text-[13.5px]')}>
                ₹{item.price}
              </span>
              {mrpPrice && mrpPrice > item.price && (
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
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.8, opacity: 0 }}
                      transition={{ type: 'spring', stiffness: 520, damping: 28 }}
                      className={cn(
                        'flex items-center bg-[#0C831F] text-white rounded-lg overflow-hidden shadow-sm',
                        compact ? 'h-7' : 'h-8'
                      )}
                    >
                      <button
                        type="button"
                        onClick={handleDecrement}
                        aria-label="Remove one"
                        className="w-6 h-full flex items-center justify-center active:bg-black/15"
                      >
                        <Minus size={12} strokeWidth={3} />
                      </button>
                      <motion.span
                        key={totalQuantity}
                        initial={{ y: -5, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ duration: 0.14 }}
                        className="min-w-[18px] text-center text-[11px] font-extrabold tabular-nums"
                      >
                        {totalQuantity}
                      </motion.span>
                      <button
                        type="button"
                        onClick={handleIncrement}
                        aria-label="Add one"
                        className="w-6 h-full flex items-center justify-center active:bg-black/15"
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
                        'bg-[#F7FFF8] hover:bg-[#EBF9EE] text-[#0C831F] border border-[#0C831F] rounded-lg flex flex-col items-center justify-center leading-none shadow-[0_1px_2px_rgba(12,131,31,0.08)]',
                        hasMultipleVariants ? 'px-2.5 py-1 min-w-[60px]' : compact ? 'h-7 px-3' : 'h-8 px-3.5'
                      )}
                    >
                      <span className="text-[11px] font-extrabold uppercase tracking-wide">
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

      <FoodDetailModal
        item={item}
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
      />
    </>
  );
});

export default FoodCard;
