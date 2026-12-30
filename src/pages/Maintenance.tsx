import React from 'react';
import { motion } from 'motion/react';
import { Hammer, Instagram, Twitter, Phone } from 'lucide-react';

const Maintenance: React.FC = () => {
  return (
    <div className="min-h-screen bg-bg-main flex flex-col items-center justify-center p-6 text-center">
      <motion.div 
        initial={{ scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="w-24 h-24 rounded-full shadow-lg overflow-hidden mb-8"
      >
        <img src="/zypto-logo.png" alt="Zypto" className="w-full h-full object-contain" />
      </motion.div>
      
      <h1 className="text-3xl font-black text-text-primary uppercase tracking-tighter italic mb-4">
        Under Maintenance
      </h1>
      
      <p className="text-text-muted font-bold text-sm max-w-xs mb-12">
        We're currently updating our store to serve you better. We'll be back online shortly!
      </p>

      <div className="grid grid-cols-1 gap-4 w-full max-w-xs">
        <a href="tel:+919234999121" className="flex items-center justify-center gap-3 bg-bg-card border border-border-subtle p-5 rounded-2xl text-text-primary font-black uppercase tracking-widest text-xs shadow-soft active:scale-95 transition-all">
          <Phone size={18} className="text-primary" />
          Call Support
        </a>
        
        <div className="flex gap-4 items-center justify-center mt-4">
          <div className="w-12 h-12 bg-bg-card border border-border-subtle rounded-xl flex items-center justify-center text-text-muted hover:text-primary transition-colors cursor-pointer shadow-soft">
            <Instagram size={20} />
          </div>
          <div className="w-12 h-12 bg-bg-card border border-border-subtle rounded-xl flex items-center justify-center text-text-muted hover:text-primary transition-colors cursor-pointer shadow-soft">
            <Twitter size={20} />
          </div>
        </div>
      </div>

      <div className="mt-12">
        <span className="text-[10px] font-black text-accent uppercase tracking-[0.3em]">Zypto • Fast Delivery</span>
      </div>
    </div>
  );
};

export default Maintenance;
