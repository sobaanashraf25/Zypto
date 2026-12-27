import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, query, orderBy, limit, onSnapshot } from 'firebase/firestore';
import { Download, Smartphone } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Capacitor } from '@capacitor/core';
import { toast } from 'sonner';

export default function UserAppUpdates() {
  const [latestUpdate, setLatestUpdate] = useState<any>(null);
  const [isVisible, setIsVisible] = useState(false);
  const currentAppVersion = "1.0.0"; // Simulated current version

  useEffect(() => {
    // Only show updates in Capacitor/Android context or if forced
    if (!Capacitor.isNativePlatform() && !window.location.search.includes('testUpdate')) return;

    const q = query(collection(db, 'appUpdates'), orderBy('createdAt', 'desc'), limit(1));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      if (!snapshot.empty) {
        const updateData = snapshot.docs[0].data();
        if (updateData.version !== currentAppVersion) {
            setLatestUpdate(updateData);
            setIsVisible(true);
        }
      }
    });
    return () => unsubscribe();
  }, []);

  if (!latestUpdate || !isVisible) return null;

  return (
    <AnimatePresence>
      <motion.div 
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 50, opacity: 0 }}
        className="fixed bottom-20 left-4 right-4 z-50 pointer-events-none"
      >
        <div className="bg-black text-white p-4 rounded-3xl shadow-2xl border-2 border-white/10 pointer-events-auto flex items-center justify-between">
          <div className="flex-1 flex gap-3 items-center">
            <div className="w-10 h-10 bg-primary/20 text-primary rounded-full flex items-center justify-center flex-shrink-0">
               <Smartphone size={20} />
            </div>
            <div>
              <h4 className="font-black text-sm uppercase tracking-wider flex items-center gap-2">Update Available <span className="text-[9px] bg-primary text-black px-2 py-0.5 rounded-full">{latestUpdate.version}</span></h4>
              <p className="text-xs text-gray-400 font-medium">New features and fixes</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!latestUpdate.forceUpdate && (
                <button 
                  onClick={() => setIsVisible(false)}
                  className="font-bold text-xs text-gray-400 px-3 py-2"
                >
                  Later
                </button>
            )}
            <a 
              href={latestUpdate.url} 
              target="_blank" 
              rel="noopener noreferrer"
              className="bg-primary text-black font-black text-xs px-4 py-2.5 rounded-xl uppercase tracking-widest flex items-center gap-1 shadow-lg shadow-primary/20"
              onClick={() => {
                toast.success('Downloading update — open the file to install.');
              }}
            >
              <Download size={14} /> Install
            </a>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
