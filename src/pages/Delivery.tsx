import React, { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where, updateDoc, doc } from 'firebase/firestore';
import { db } from '../firebase';
import { Order } from '../types';
import { toast } from 'sonner';
import { Truck, MapPin, Phone, CheckCircle2, Navigation, Package } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const Delivery: React.FC = () => {
  const [activeOrders, setActiveOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(
      collection(db, 'orders'),
      where('status', '==', 'out-for-delivery')
    );

    const unsub = onSnapshot(q, (snapshot) => {
      setActiveOrders(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order)));
      setLoading(false);
    });

    return () => unsub();
  }, []);

  const markAsDelivered = async (orderId: string) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: 'delivered',
        updatedAt: new Date().toISOString()
      });
      toast.success('Order delivered successfully!');
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 max-w-md mx-auto pb-20">
      <div className="bg-white px-6 py-8 border-b border-gray-100 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex flex-col">
            <h1 className="text-2xl font-black text-gray-900 leading-tight">Delivery Panel</h1>
            <span className="text-[10px] font-bold text-primary uppercase tracking-widest">Active Shipments</span>
          </div>
          <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary">
            <Truck size={24} />
          </div>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {activeOrders.length === 0 ? (
          <div className="bg-white rounded-[2rem] p-12 text-center shadow-sm border border-gray-100">
            <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-6 text-gray-300">
              <Package size={40} />
            </div>
            <h3 className="text-lg font-black text-gray-900 mb-2">No active deliveries</h3>
            <p className="text-sm text-gray-500 font-medium leading-relaxed">
              When orders are marked as 'Out for Delivery', they will appear here.
            </p>
          </div>
        ) : (
          activeOrders.map((order) => (
            <motion.div 
              key={order.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-[2rem] p-6 shadow-sm border border-gray-100"
            >
              <div className="flex items-center justify-between mb-6">
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Order ID</span>
                  <span className="text-sm font-black text-gray-900">#{order.id.slice(-6).toUpperCase()}</span>
                </div>
                <div className="px-3 py-1 bg-orange-100 text-orange-600 rounded-full text-[10px] font-bold uppercase tracking-widest">
                  Out for Delivery
                </div>
              </div>

              <div className="space-y-4 mb-8">
                <div className="flex gap-4">
                  <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-400 flex-shrink-0">
                    <MapPin size={20} />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Delivery Address</span>
                    <p className="text-sm font-bold text-gray-700 leading-relaxed">{order.address}</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-400 flex-shrink-0">
                    <Phone size={20} />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">Customer Contact</span>
                    <p className="text-sm font-bold text-gray-700">{order.userName}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <a
                  href={`https://www.openstreetmap.org/directions?to=${encodeURIComponent(order.address || '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-gray-900 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 active:scale-95 transition-transform"
                >
                  <Navigation size={16} /> Navigate
                </a>
                <button 
                  onClick={() => markAsDelivered(order.id)}
                  className="bg-primary text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg shadow-primary/20 active:scale-95 transition-transform"
                >
                  <CheckCircle2 size={16} /> Delivered
                </button>
              </div>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
};

export default Delivery;
