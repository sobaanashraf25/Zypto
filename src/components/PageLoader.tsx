import React from 'react';
import { motion } from 'motion/react';
import { ShoppingBag } from 'lucide-react';

const PageLoader: React.FC = () => {
  return (
    <div className="min-h-screen bg-bg-main flex flex-col items-center justify-center p-8">
      <motion.div
        animate={{ 
          scale: [1, 1.08, 1],
        }}
        transition={{ 
          duration: 1.8, 
          repeat: Infinity, 
          ease: "easeInOut" 
        }}
        className="mb-6 w-28 h-28 rounded-full shadow-lg overflow-hidden"
      >
        <img src="/zypto-logo.png" alt="Zypto" className="w-full h-full object-contain" />
      </motion.div>
      
      <div className="flex flex-col items-center gap-2">
        <h2 className="text-xl font-black text-text-primary uppercase tracking-widest italic">Zypto</h2>
        <div className="w-32 h-1 bg-bg-sub rounded-full overflow-hidden">
          <motion.div
            initial={{ x: "-100%" }}
            animate={{ x: "100%" }}
            transition={{ 
              duration: 1.5, 
              repeat: Infinity, 
              ease: "linear" 
            }}
            className="h-full bg-primary"
          />
        </div>
        <p className="text-[10px] font-black text-text-muted uppercase tracking-[0.3em] mt-2">Loading...</p>
      </div>
    </div>
  );
};

export default PageLoader;
