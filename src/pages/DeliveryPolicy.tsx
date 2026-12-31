import React from 'react';
import { ArrowLeft, Truck, Clock, ShieldCheck, MapPin } from 'lucide-react';
import { motion } from 'motion/react';
import { useSafeBack } from '../lib/backHandler';

const DeliveryPolicy: React.FC = () => {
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
        <h1 className="text-xl font-black text-gray-900 tracking-tight">Delivery Policy</h1>
      </div>

      <div className="p-6 space-y-8">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-primary/10 p-8 rounded-[2.5rem] flex flex-col items-center text-center border border-primary/20 shadow-inner"
        >
          <div className="w-20 h-20 bg-white rounded-3xl flex items-center justify-center text-primary shadow-xl mb-6">
            <Truck size={40} strokeWidth={3} />
          </div>
          <h2 className="text-2xl font-black text-gray-900 mb-2 leading-tight tracking-tight">Flash Delivery</h2>
          <p className="text-gray-500 text-sm font-medium leading-relaxed">We ensure your groceries reach you fresh and intact, in minutes.</p>
        </motion.div>

        <div className="space-y-6">
          <div className="flex gap-5">
            <div className="w-14 h-14 bg-gray-50 rounded-2xl flex items-center justify-center text-gray-400 flex-shrink-0 border border-gray-100 shadow-soft">
              <Clock size={24} strokeWidth={3} />
            </div>
            <div>
              <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest mb-2">Delivery Time</h3>
              <p className="text-xs text-gray-500 font-medium leading-relaxed">Expected delivery time is 15 minutes depending on your distance from the nearest Zypto Store.</p>
            </div>
          </div>

          <div className="flex gap-5">
            <div className="w-14 h-14 bg-gray-50 rounded-2xl flex items-center justify-center text-gray-400 flex-shrink-0 border border-gray-100 shadow-soft">
              <MapPin size={24} strokeWidth={3} />
            </div>
            <div>
              <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest mb-2">Delivery Radius</h3>
              <p className="text-xs text-gray-500 font-medium leading-relaxed">We currently deliver within a selective radius from our stores to maintain our 10-minute promise.</p>
            </div>
          </div>

          <div className="flex gap-5">
            <div className="w-14 h-14 bg-gray-50 rounded-2xl flex items-center justify-center text-gray-400 flex-shrink-0 border border-gray-100 shadow-soft">
              <ShieldCheck size={24} strokeWidth={3} />
            </div>
            <div>
              <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest mb-2">Safe Handling</h3>
              <p className="text-xs text-gray-500 font-medium leading-relaxed">Our delivery partners follow strict hygiene protocols, including regular sanitization and contactless delivery options.</p>
            </div>
          </div>
        </div>

        <div className="bg-gray-50 p-8 rounded-[2.5rem] border border-gray-100 shadow-soft">
          <h3 className="text-sm font-black text-gray-900 uppercase tracking-widest mb-4">Delivery Charges</h3>
          <ul className="space-y-3">
            <li className="flex items-center justify-between text-xs font-bold text-gray-600">
              <span>0 - 2 km</span>
              <span className="text-primary">FREE</span>
            </li>
            <li className="flex items-center justify-between text-xs font-bold text-gray-600">
              <span>2 - 5 km</span>
              <span className="text-gray-900">₹20 - ₹50</span>
            </li>
            <li className="flex items-center justify-between text-xs font-bold text-gray-600">
              <span>Above 5 km</span>
              <span className="text-red-500">Not Available</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default DeliveryPolicy;
