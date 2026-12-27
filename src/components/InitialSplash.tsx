import React from 'react';
import { motion } from 'motion/react';
import { ShoppingBag } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

const InitialSplash: React.FC = () => {
  const { shopSettings } = useAppContext();

  return (
    <motion.div 
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ 
        opacity: 0,
        scale: 1.05,
        transition: { duration: 0.6, ease: "easeInOut" }
      }}
      className="fixed inset-0 z-[200] flex flex-col items-center justify-center overflow-hidden bg-[#FBFBFB]"
    >
      <div className="relative z-10 flex flex-col items-center">
        {/* Glow effect */}
        <motion.div
           initial={{ opacity: 0 }}
           animate={{ opacity: 0.2 }}
           transition={{ duration: 1 }}
           className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-[#F8CB46] blur-3xl rounded-full"
        />

        {/* Yellow Circle with Logo */}
        <motion.div 
          initial={{ scale: 0.8, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="relative mb-4"
        >
          <div className="w-24 h-24 rounded-full flex items-center justify-center shadow-lg transition-transform" style={{ backgroundColor: '#F8CB46' }}>
             {shopSettings?.logoImage ? (
               <img src={shopSettings.logoImage} alt="Logo" className="w-16 h-16 object-contain" />
             ) : (
               <ShoppingBag size={48} strokeWidth={2.5} className="text-[#D35400] drop-shadow-sm" />
             )}
          </div>
        </motion.div>
        
        {/* App Name */}
        <motion.div 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.8, ease: "easeOut" }}
          className="text-center relative z-10"
        >
          <h1 className="text-[40px] font-extrabold italic text-[#212121] tracking-tighter uppercase" style={{ fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', letterSpacing: '-0.05em' }}>
            {shopSettings?.shopName || 'ZYPTO'}
          </h1>
        </motion.div>
      </div>
    </motion.div>
  );
};

export default InitialSplash;
