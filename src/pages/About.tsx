import React from 'react';
import { ArrowLeft, Info, Heart, Shield, Instagram } from 'lucide-react';
import { motion } from 'motion/react';
import { useSafeBack } from '../lib/backHandler';

const About: React.FC = () => {
  const safeBack = useSafeBack('/profile');

  return (
    <div className="min-h-screen bg-white max-w-md mx-auto pb-20">
      <div
        className="bg-white px-4 py-4 flex items-center gap-4 sticky top-0 z-40 border-b border-gray-100"
        style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
      >
        <button
          type="button"
          onClick={safeBack}
          aria-label="Go back"
          className="p-2.5 hover:bg-gray-100 rounded-full transition-colors active:scale-90"
        >
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-xl font-black text-gray-900 tracking-tight">About Zypto</h1>
      </div>

      <div className="p-6 space-y-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative h-48 rounded-[2.5rem] overflow-hidden shadow-2xl bg-gradient-to-br from-[#0F8C46] via-[#126E3A] to-[#0B4624] flex items-end p-8"
        >
          <div className="absolute -right-8 -top-8 w-40 h-40 rounded-full bg-white/10 blur-xl" />
          <img
            src="/zypto-logo.png"
            alt="Zypto Store"
            className="absolute right-6 top-6 w-20 h-20 object-contain rounded-2xl bg-white/95 p-2 shadow-lg"
          />
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.22em] text-emerald-200 mb-1">
              Sherghati&apos;s Fastest Store
            </p>
            <h2 className="text-2xl font-black text-white">Our Mission</h2>
          </div>
        </motion.div>

        <div className="space-y-4">
          <div className="flex items-center gap-3 text-primary">
            <img src="/zypto-logo.png" alt="Zypto" className="w-10 h-10 rounded-full object-contain shadow-sm" />
            <h3 className="text-lg font-black text-gray-900 uppercase tracking-widest">The Zypto Way</h3>
          </div>
          <p className="text-gray-600 font-medium leading-relaxed">
            Zypto is built on the promise of speed and convenience. We bring the freshest groceries and daily essentials to your doorstep in as little as 15 minutes. 
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="bg-gray-50 p-6 rounded-[2rem] border border-gray-100">
            <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary mb-4">
              <Heart size={20} fill="currentColor" />
            </div>
            <h4 className="text-sm font-black text-gray-900 mb-2">Selected with Care</h4>
            <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest leading-relaxed">Every item is handpicked to ensure the highest quality for our customers.</p>
          </div>
          <div className="bg-gray-50 p-6 rounded-[2rem] border border-gray-100">
            <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center text-blue-600 mb-4">
              <Shield size={20} />
            </div>
            <h4 className="text-sm font-black text-gray-900 mb-2">Safety First</h4>
            <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest leading-relaxed">We maintain the highest standards of hygiene and safety during every delivery.</p>
          </div>
        </div>

        <div className="bg-primary/5 p-8 rounded-[2.5rem] border border-primary/10">
          <div className="flex items-center gap-3 mb-4">
            <Info className="text-primary" size={24} />
            <h3 className="text-lg font-black text-gray-900 uppercase tracking-widest">Our Vision</h3>
          </div>
          <p className="text-gray-600 font-medium leading-relaxed italic">
            "To simplify your life by providing lightning-fast access to everything you need, whenever you need it."
          </p>
        </div>

        <div className="flex justify-center pt-4">
          <a 
            href="https://www.instagram.com/sobaanashraf/" 
            target="_blank" 
            rel="noopener noreferrer"
            className="flex items-center gap-3 bg-gradient-to-tr from-purple-600 to-pink-500 text-white px-8 py-4 rounded-[2rem] font-bold shadow-xl active:scale-95 transition-all"
          >
            <Instagram size={24} /> Follow on Instagram
          </a>
        </div>
      </div>
    </div>
  );
};

export default About;
