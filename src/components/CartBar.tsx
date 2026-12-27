import React from 'react';
import { useCart } from '../context/CartContext';
import { ShoppingBag, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';

const CartBar: React.FC = () => {
  const { cart, totalItems, subtotal, savings } = useCart();
  const navigate = useNavigate();

  if (totalItems === 0) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        className="fixed bottom-24 left-4 right-4 z-[110] max-w-md mx-auto"
      >
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => navigate('/cart')}
          className="w-full bg-accent text-white py-3.5 px-5 rounded-2xl shadow-xl shadow-accent/20 flex items-center justify-between border border-white/10"
        >
          <div className="flex items-center gap-4">
            <div className="flex flex-col items-start leading-tight">
              <span className="text-[10px] font-black tracking-widest opacity-80 uppercase">
                {totalItems} {totalItems === 1 ? 'ITEM' : 'ITEMS'}
              </span>
              <span className="text-base font-black tracking-tight">₹{subtotal}</span>
            </div>
            {savings > 0 && (
              <div className="h-8 w-[1px] bg-white/20" />
            )}
            {savings > 0 && (
              <div className="flex flex-col items-start leading-tight">
                <span className="text-[9px] font-bold opacity-70 uppercase tracking-tight">Saved</span>
                <span className="text-[11px] font-black text-yellow-300 italic">₹{Math.round(savings)}</span>
              </div>
            )}
          </div>
          
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-black uppercase tracking-widest">View Cart</span>
            <ChevronRight size={18} strokeWidth={4} />
          </div>
        </motion.button>
      </motion.div>
    </AnimatePresence>
  );
};

export default CartBar;
