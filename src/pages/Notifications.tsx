import React, { useEffect, useState } from 'react';
import { collection, query, orderBy, onSnapshot, where } from 'firebase/firestore';
import { db } from '../firebase';
import { useAppContext } from '../context/AppContext';
import { Bell, Tag, Info, ChevronRight, Clock, Trash2, ShoppingBag } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';

interface Notification {
  id: string;
  title: string;
  body: string;
  type: 'coupon' | 'order' | 'info';
  createdAt: string;
  read: boolean;
  couponCode?: string;
}

const Notifications: React.FC = () => {
  const { user } = useAppContext();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'notifications'),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Notification));
      setNotifications(items);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-50">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="bg-gray-50 min-h-screen pb-40 max-w-md mx-auto">
      <div className="bg-white px-6 py-8 border-b border-gray-100 sticky top-0 z-20 shadow-sm">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">Notifications</h1>
          <div className="bg-primary/10 px-3 py-1 rounded-full">
            <span className="text-[10px] font-black text-primary uppercase tracking-widest">
              {notifications.length} Total
            </span>
          </div>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
            <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center text-gray-300">
              <Bell size={40} />
            </div>
            <div>
              <h3 className="text-lg font-black text-gray-900 uppercase tracking-tight">No Notifications</h3>
              <p className="text-sm font-medium text-gray-400 max-w-[200px] mx-auto mt-1">
                We'll notify you when there are new offers or updates!
              </p>
            </div>
          </div>
        ) : (
          <AnimatePresence>
            {notifications.map((notif, idx) => (
              <motion.div
                key={notif.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 relative overflow-hidden group active:scale-[0.98] transition-all"
                onClick={() => {
                  if (notif.type === 'coupon') navigate('/search');
                }}
              >
                {notif.type === 'coupon' && (
                  <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-full -mr-12 -mt-12 transition-transform group-hover:scale-110" />
                )}
                
                <div className="flex gap-4">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${
                    notif.type === 'coupon' ? 'bg-orange-100 text-orange-600' :
                    notif.type === 'order' ? 'bg-blue-100 text-blue-600' :
                    'bg-gray-100 text-gray-600'
                  }`}>
                    {notif.type === 'coupon' ? <Tag size={24} /> :
                     notif.type === 'order' ? <ShoppingBag size={24} /> :
                     <Info size={24} />}
                  </div>
                  
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-black text-gray-900 leading-tight">{notif.title}</h3>
                      <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                        <Clock size={10} /> {new Date(notif.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-gray-500 leading-relaxed">
                      {notif.body}
                    </p>
                    {notif.couponCode && (
                      <div className="mt-3 inline-flex items-center gap-2 bg-primary/5 border border-primary/10 px-3 py-1.5 rounded-lg">
                        <span className="text-[10px] font-black text-primary uppercase tracking-widest">Code: {notif.couponCode}</span>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
};

export default Notifications;
