import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ShoppingBag } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

const SplashScreen: React.FC = React.memo(() => {
  const { shopSettings } = useAppContext();
  
  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ 
        opacity: 0,
        y: -10,
        transition: { duration: 0.6, ease: "easeInOut" }
      }}
      className="fixed inset-0 z-[200] bg-[#FBFBFB] flex flex-col justify-center overflow-hidden"
    >
      {/* Background decorations */}
      <div className="absolute top-[-10%] left-[-10%] w-[120%] h-[50%] bg-gradient-to-b from-[#F8CB46]/30 to-transparent blur-3xl opacity-60 rounded-b-[100%]" />
      
      <div className="relative z-10 flex flex-col items-center px-6">
        <motion.div 
          initial={{ opacity: 0, y: -20, scale: 0.8 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="w-16 h-16 rounded-2xl bg-[#F8CB46] shadow-xl flex items-center justify-center mb-8 rotate-3"
        >
          {shopSettings?.logoImage ? (
             <img src={shopSettings.logoImage} alt="Logo" className="w-10 h-10 object-contain" />
          ) : (
             <ShoppingBag size={32} className="text-[#D35400] drop-shadow-sm" strokeWidth={2.5} />
          )}
        </motion.div>

        <motion.div
           initial={{ opacity: 0, scale: 0.95, y: 10 }}
           animate={{ opacity: 1, scale: 1, y: 0 }}
           transition={{ delay: 0.2, duration: 0.8, ease: "easeOut" }}
           className="text-center w-full max-w-sm"
        >
           <h1 className="text-5xl font-extrabold text-[#2d2d2d] tracking-tighter leading-[1.1] mb-5">
             <span className="block text-[#4a4a4a]">Everything</span>
             <span className="block text-[#4a4a4a]">delivered</span>
             in <span className="italic text-[#4a4a4a]">15 minutes</span>
           </h1>
           <p className="text-[#6b6b6b] font-medium text-lg px-4 leading-snug">
             Groceries, electronics, and more right to your doorstep.
           </p>
        </motion.div>

        {/* Floating animated items */}
        <div className="relative w-full h-48 mt-12 flex justify-center items-center">
            <motion.div 
              initial={{ opacity: 0, x: -20, rotate: -15 }}
              animate={{ opacity: 1, x: 0, rotate: [-6, 6, -6], y: [0, -10, 0] }}
              transition={{ 
                opacity: { duration: 0.5, delay: 0.4 },
                x: { duration: 0.5, delay: 0.4 },
                rotate: { repeat: Infinity, duration: 5, ease: "easeInOut" },
                y: { repeat: Infinity, duration: 4, ease: "easeInOut" }
              }}
              className="absolute left-6 top-4 w-20 h-20 bg-white rounded-2xl shadow-xl border border-gray-100 flex items-center justify-center z-20"
            >
               <span className="text-4xl select-none">🥦</span>
            </motion.div>
            
            <motion.div 
              initial={{ opacity: 0, x: 20, rotate: 20 }}
              animate={{ opacity: 1, x: 0, rotate: [12, -2, 12], y: [0, 8, 0] }}
              transition={{ 
                opacity: { duration: 0.5, delay: 0.5 },
                x: { duration: 0.5, delay: 0.5 },
                rotate: { repeat: Infinity, duration: 6, ease: "easeInOut" },
                y: { repeat: Infinity, duration: 5, ease: "easeInOut" }
              }}
              className="absolute right-4 top-0 w-24 h-24 bg-white rounded-[2rem] shadow-2xl border border-gray-100 flex items-center justify-center z-10"
            >
               <span className="text-5xl select-none">🥛</span>
            </motion.div>
            
            <motion.div 
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: [0, -8, 0] }}
              transition={{ 
                opacity: { duration: 0.6, delay: 0.6 },
                y: { repeat: Infinity, duration: 3.5, ease: "easeInOut", delay: 0.8 }
              }}
              className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[104px] h-[104px] bg-white rounded-full shadow-[0_20px_40px_-15px_rgba(0,0,0,0.12)] border border-gray-100 flex items-center justify-center z-30"
            >
               <span className="text-5xl drop-shadow-md select-none -ml-1">🛒</span>
            </motion.div>
        </div>
      </div>
    </motion.div>
  );
});

export default SplashScreen;
