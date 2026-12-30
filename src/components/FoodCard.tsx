import React, { useState, memo } from 'react';
import { Plus, Minus } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { FoodItem } from '../types';
import { useAppContext } from '../context/AppContext';
import { toast } from 'sonner';
import { cn } from '../lib/utils';
import { getItemShopLabel } from '../lib/shops';
import { getCardImageUrl } from '../lib/imageQuality';
import FoodDetailModal from './FoodDetailModal';

interface FoodCardProps {
  item: FoodItem;
  horizontal?: boolean;
  compact?: boolean;
}

const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=900&q=90';

const FoodCard: React.FC<FoodCardProps> = memo(({ item, horizontal = false, compact = false }) => {
  const { cart, shops, language, addToCart, updateCartItemQuantity } = useAppContext();
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [useRawFallback, setUseRawFallback] = useState(false);
  const isHindi = language === 'hindi';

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
  const rawImg = item.image || FALLBACK_IMG;
  const displayImg = useRawFallback ? rawImg : getCardImageUrl(rawImg) || rawImg;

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
          'bg-bg-card border border-border-subtle rounded-xl overflow-hidden flex relative transition-all hover:shadow-medium cursor-pointer group',
          horizontal ? 'flex-row min-h-[108px]' : 'flex-col',
          totalQuantity > 0 && 'border-accent/40 shadow-soft'
        )}
      >
        <div
          className={cn(
            'relative bg-white flex items-center justify-center overflow-hidden shrink-0',
            horizontal ? 'w-24 h-full p-2 border-r border-border-subtle/60' : 'aspect-square w-full p-2.5'
          )}
        >
          <img
            src={displayImg}
            alt={item.name}
            decoding="async"
            className={cn(
              'w-full h-full object-contain transition-transform duration-300 group-hover:scale-105',
              !isAvailable && 'grayscale opacity-40'
            )}
            style={{ filter: 'contrast(1.02) saturate(1.03)' }}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={(e) => {
              const target = e.currentTarget;
              if (!useRawFallback && rawImg !== displayImg) {
                setUseRawFallback(true);
              } else if (target.src !== FALLBACK_IMG) {
                target.src = FALLBACK_IMG;
              }
            }}
          />

          {item.discountPercentage && item.discountPercentage > 0 && isAvailable && (
            <span className="absolute top-1.5 left-1.5 bg-blue-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
              {item.discountPercentage}% OFF
            </span>
          )}

          {hasMultipleVariants && isAvailable && (
            <span className="absolute bottom-1.5 right-1.5 bg-white/95 border border-border-subtle text-text-muted text-[9px] font-semibold px-1.5 py-0.5 rounded">
              {item.variants!.length} {isHindi ? 'ऑप्शन' : 'opts'}
            </span>
          )}

          {!isAvailable && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/75">
              <span className="text-[10px] font-bold text-text-secondary border border-border-strong bg-white px-2 py-0.5 rounded">
                {isHindi ? 'खत्म' : 'Out of Stock'}
              </span>
            </div>
          )}
        </div>

        <div className={cn('flex-1 flex flex-col justify-between gap-2', compact ? 'p-2' : 'p-2.5')}>
          <div className="min-w-0">
            <h3
              className={cn(
                'font-semibold text-text-primary leading-snug line-clamp-2',
                compact ? 'text-xs' : 'text-[13px]'
              )}
            >
              {item.name}
            </h3>
            <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-text-muted truncate">
              <span>{item.unit || '1 pc'}</span>
              {shopLabel && !compact && (
                <span className="truncate">• {shopLabel}</span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 mt-auto pt-1">
            <div className="flex flex-col leading-none">
              <span className={cn('font-bold text-text-primary', compact ? 'text-xs' : 'text-sm')}>
                ₹{item.price}
              </span>
              {item.discountPercentage && item.discountPercentage > 0 && !compact && (
                <span className="text-[10px] text-text-muted line-through mt-0.5">
                  ₹{Math.round(item.price / (1 - item.discountPercentage / 100))}
                </span>
              )}
            </div>

            {isAvailable && (
              <div onClick={(e) => e.stopPropagation()} className="shrink-0">
                <AnimatePresence mode="wait" initial={false}>
                  {totalQuantity > 0 ? (
                    <motion.div
                      key="stepper"
                      initial={{ scale: 0.78, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.78, opacity: 0 }}
                      transition={{ type: 'spring', stiffness: 520, damping: 28 }}
                      className="flex items-center bg-accent text-white rounded-lg overflow-hidden h-7 shadow-sm"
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
                        initial={{ y: -6, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ duration: 0.14 }}
                        className="min-w-[18px] text-center text-[11px] font-bold"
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
                      initial={{ scale: 0.85, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.85, opacity: 0 }}
                      whileTap={{ scale: 0.9 }}
                      transition={{ type: 'spring', stiffness: 520, damping: 28 }}
                      onClick={handleAdd}
                      className="h-7 px-3 bg-white text-accent border border-accent/40 hover:bg-accent/5 text-[11px] font-bold rounded-lg uppercase tracking-wide"
                    >
                      {isHindi ? 'जोड़ें' : 'ADD'}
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
