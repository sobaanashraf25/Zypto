import React from 'react';
import { motion } from 'motion/react';
import { useAppContext } from '../context/AppContext';

export default function PageTutorial({ pageName }: { pageName: string }) {
  const { shopSettings } = useAppContext();
  const url = shopSettings?.pageTutorials?.[pageName];

  if (!url) return null;

  const isVideo = url.toLowerCase().endsWith('.mp4');

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="mt-6 mb-8 w-full rounded-[2.5rem] overflow-hidden border-4 border-gray-50 shadow-xl relative bg-black/5"
    >
      <div className="absolute top-4 left-4 bg-black/50 backdrop-blur-md px-3 py-1.5 rounded-full z-10 flex items-center gap-2">
        <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
        <span className="text-[10px] font-bold text-white uppercase tracking-widest">How it works</span>
      </div>
      {isVideo ? (
        <video 
          src={url} 
          autoPlay 
          loop 
          muted 
          playsInline 
          className="w-full aspect-[4/3] object-cover"
        />
      ) : (
        <img 
          src={url} 
          alt={`${pageName} tutorial`} 
          className="w-full aspect-[4/3] object-cover"
          referrerPolicy="no-referrer"
        />
      )}
    </motion.div>
  );
}
