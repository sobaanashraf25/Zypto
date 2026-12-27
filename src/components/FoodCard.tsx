import React, { useState, memo } from 'react';
import { Plus, Minus } from 'lucide-react';
import { FoodItem } from '../types';
import { useAppContext } from '../context/AppContext';
import { toast } from 'sonner';
import { cn } from '../lib/utils';
import { getItemShopLabel } from '../lib/shops';
import FoodDetailModal from './FoodDetailModal';

interface FoodCardProps {
  item: FoodItem;
  horizontal?: boolean;
  compact?: boolean;
}

const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=400&q=80';

const FoodCard: React.FC<FoodCardProps> = memo(({ item, horizontal = false, compact = false }) => {
  const { cart, shops, language, addToCart, updateCartItemQuantity } = useAppContext();
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const isHindi = language === 'hindi';

  if (item.stock === 0) {
    return null;
  }

  const cartItems = cart.filter((i: any) => i.id === item.id);
  const totalQuantity = cartItems.reduce((sum: number, i: any) => sum + i.quantity, 0);

  const isSimpleItem = !item.variants || item.variants.length === 0;
  const cartItemId = isSimpleItem ? `${item.id}-default` : null;
  const shopLabel = getItemShopLabel(item, shops || []);
  const isAvailable = item.available !== false && (item.stock === undefined || item.stock > 0);

  const handleAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isSimpleItem) {
      setIsDetailOpen(true);
    } else {
      addToCart(item);
    }
  };

  const handleIncrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isSimpleItem && cartItemId) {
      updateCartItemQuantity(cartItemId, 1);
    } else {
      setIsDetailOpen(true);
    }
  };

  const handleDecrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isSimpleItem && cartItemId) {
      updateCartItemQuantity(cartItemId, -1);
    } else {
      toast.info(isHindi ? 'कार्ट में मात्रा बदलें' : 'Please change quantity in cart');
    }
  };

  return (
    <>
      <div
        onClick={() => setIsDetailOpen(true)}
        className={cn(
          'bg-bg-card border border-border-subtle rounded-xl overflow-hidden flex relative transition-shadow hover:shadow-medium cursor-pointer',
          horizontal ? 'flex-row min-h-[108px]' : 'flex-col',
          totalQuantity > 0 && 'border-accent/40'
        )}
      >
        <div
          className={cn(
            'relative bg-white flex items-center justify-center overflow-hidden shrink-0',
            horizontal ? 'w-24 h-full p-2 border-r border-border-subtle/60' : 'aspect-square w-full p-2.5'
          )}
        >
          <img
            src={item.image || FALLBACK_IMG}
            alt={item.name}
            className={cn(
              'w-full h-full object-contain',
              !isAvailable && 'grayscale opacity-40'
            )}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={(e) => {
              const target = e.currentTarget;
              if (target.src !== FALLBACK_IMG) target.src = FALLBACK_IMG;
            }}
          />

          {item.discountPercentage && item.discountPercentage > 0 && isAvailable && (
            <span className="absolute top-1.5 left-1.5 bg-blue-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
              {item.discountPercentage}% OFF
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
                {totalQuantity > 0 ? (
                  <div className="flex items-center bg-accent text-white rounded-lg overflow-hidden h-7">
                    <button
                      type="button"
                      onClick={handleDecrement}
                      aria-label="Remove one"
                      className="w-6 h-full flex items-center justify-center active:bg-black/10"
                    >
                      <Minus size={12} strokeWidth={3} />
                    </button>
                    <span className="min-w-[18px] text-center text-[11px] font-bold">{totalQuantity}</span>
                    <button
                      type="button"
                      onClick={handleIncrement}
                      aria-label="Add one"
                      className="w-6 h-full flex items-center justify-center active:bg-black/10"
                    >
                      <Plus size={12} strokeWidth={3} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleAdd}
                    className="h-7 px-3 bg-white text-accent border border-accent/40 text-[11px] font-bold rounded-lg active:scale-95 transition-transform uppercase tracking-wide"
                  >
                    {isHindi ? 'जोड़ें' : 'ADD'}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <FoodDetailModal
        item={item}
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
      />
    </>
  );
});

export default FoodCard;
