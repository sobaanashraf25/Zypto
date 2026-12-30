import React from 'react';
import { useCart } from '../context/CartContext';
import { ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { getCardImageUrl } from '../lib/imageQuality';

interface CartBarProps {
  embedded?: boolean;
}

const CartBar: React.FC<CartBarProps> = ({ embedded = false }) => {
  const { cart, totalItems, subtotal, savings } = useCart();
  const navigate = useNavigate();
  const previewImages = cart.slice(0, 3);

  const button = (
    <motion.div
      key="cart-bar"
      initial={{ y: 40, opacity: 0, scale: 0.96 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      exit={{ y: 40, opacity: 0, scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      className={embedded ? 'pointer-events-auto w-full' : 'fixed left-4 right-4 z-[110] max-w-md mx-auto pointer-events-none'}
      style={embedded ? undefined : { bottom: 'calc(5rem + env(safe-area-inset-bottom, 0px))' }}
    >
      <motion.button
        whileTap={{ scale: 0.97 }}
        onClick={() => navigate('/cart')}
        className="pointer-events-auto w-full bg-accent text-white py-2.5 px-3.5 rounded-2xl shadow-lg shadow-accent/25 flex items-center justify-between border border-white/10"
      >
        <div className="flex items-center gap-3 min-w-0">
          {/* Blinkit-style stacked item thumbnails */}
          <div className="flex items-center -space-x-2.5 shrink-0">
            {previewImages.map((item: any, idx: number) => (
              <motion.div
                key={`${item.id}-${idx}`}
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 500, damping: 28 }}
                className="w-8 h-8 rounded-lg bg-white border-2 border-accent overflow-hidden p-0.5 shadow-sm"
              >
                <img
                  src={getCardImageUrl(item.image) || item.image}
                  alt={item.name}
                  className="w-full h-full object-contain"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    if (item.image && e.currentTarget.src !== item.image) {
                      e.currentTarget.src = item.image;
                    }
                  }}
                />
              </motion.div>
            ))}
          </div>

          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex flex-col items-start leading-tight">
              <motion.span
                key={totalItems}
                initial={{ y: -6, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                className="text-[10px] font-bold tracking-wider opacity-90 uppercase"
              >
                {totalItems} {totalItems === 1 ? 'ITEM' : 'ITEMS'}
              </motion.span>
              <motion.span
                key={subtotal}
                initial={{ scale: 1.12 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                className="text-sm font-black tracking-tight"
              >
                ₹{subtotal}
              </motion.span>
            </div>

            {savings > 0 && (
              <>
                <div className="h-6 w-px bg-white/25" />
                <div className="flex flex-col items-start leading-tight">
                  <span className="text-[9px] font-semibold opacity-75 uppercase">Saved</span>
                  <span className="text-[11px] font-black text-yellow-200">₹{Math.round(savings)}</span>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0 pl-2">
          <span className="text-xs font-black uppercase tracking-wider">View Cart</span>
          <ChevronRight size={16} strokeWidth={3} />
        </div>
      </motion.button>
    </motion.div>
  );

  return <AnimatePresence>{totalItems > 0 && button}</AnimatePresence>;
};

export default CartBar;
