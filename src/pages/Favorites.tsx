import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Heart, ShoppingBag } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import FoodCard from '../components/FoodCard';
import { motion } from 'motion/react';
import { useSafeBack } from '../lib/backHandler';

const Favorites = () => {
  const { foodItems, profile } = useAppContext();
  const navigate = useNavigate();
  const safeBack = useSafeBack('/');

  const favoriteItems = foodItems.filter(item => profile?.favorites?.includes(item.id));

  return (
    <div className="bg-bg-main min-h-screen pb-40 max-w-md mx-auto transition-colors duration-300">
      <div
        className="sticky top-0 z-50 bg-bg-glass backdrop-blur-xl border-b border-border-subtle px-4 py-6 flex items-center gap-4"
        style={{ paddingTop: 'calc(1.5rem + env(safe-area-inset-top, 0px))' }}
      >
        <button 
          type="button"
          onClick={safeBack} 
          className="p-3 bg-bg-elevated text-text-primary rounded-2xl shadow-soft hover:shadow-medium transition-all active:scale-90"
        >
          <ArrowLeft size={24} />
        </button>
        <div className="flex flex-col">
          <h1 className="text-xl font-black text-text-primary tracking-tight">Favorites</h1>
          <span className="text-[10px] font-black text-text-muted uppercase tracking-[0.2em]">{favoriteItems.length} ITEM{favoriteItems.length !== 1 ? 'S' : ''}</span>
        </div>
      </div>

      <div className="p-6">
        {favoriteItems.length > 0 ? (
          <div className="space-y-6">
            {favoriteItems.map((item) => (
              <FoodCard key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <div className="h-[70vh] flex flex-col items-center justify-center text-center p-10">
            <div className="w-32 h-32 bg-primary/5 rounded-full flex items-center justify-center mb-8 relative">
              <Heart size={64} className="text-primary/20" />
              <motion.div 
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
                className="absolute"
              >
                <Heart size={48} className="text-primary drop-shadow-lg" />
              </motion.div>
            </div>
            <h3 className="text-2xl font-black text-text-primary tracking-tight">Empty Favourites</h3>
            <p className="text-sm text-text-muted mt-3 font-medium leading-relaxed max-w-[240px] mx-auto">Tap on the heart icon on any product to save it here for later.</p>
            <button 
              onClick={() => navigate('/')}
              className="mt-10 bg-accent text-white px-10 py-4 rounded-2xl font-bold shadow-lg shadow-accent/20 active:scale-95 transition-all text-sm uppercase tracking-widest"
            >
              Start Shopping
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Favorites;
