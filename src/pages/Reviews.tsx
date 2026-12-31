import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Star, MessageSquare, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { collection, query, where, onSnapshot, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAppContext } from '../context/AppContext';
import { toast } from 'sonner';
import { Review } from '../types';
import { formatDate, safeGetDate } from '../lib/dateUtils';
import { useBackHandler, useSafeBack } from '../lib/backHandler';

const Reviews: React.FC = () => {
  const { user } = useAppContext();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const navigate = useNavigate();
  const safeBack = useSafeBack('/profile');

  useBackHandler(isDeleteModalOpen, () => setIsDeleteModalOpen(false));

  useEffect(() => {
    if (!user) return;

    const q = query(collection(db, 'reviews'), where('userId', '==', user.uid));
    const unsub = onSnapshot(q, (snapshot) => {
      setReviews(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Review)));
      setLoading(false);
    });

    return () => unsub();
  }, [user]);

  const confirmDelete = async () => {
    if (!itemToDelete) return;
    try {
      await deleteDoc(doc(db, 'reviews', itemToDelete));
      toast.success('Review deleted');
      setIsDeleteModalOpen(false);
      setItemToDelete(null);
    } catch (error) {
      toast.error('Failed to delete review');
    }
  };

  return (
    <div className="bg-gray-50 min-h-screen pb-40 max-w-md mx-auto">
      <div
        className="sticky top-0 z-50 bg-white px-4 py-4 flex items-center gap-3 border-b border-gray-100 shadow-sm"
        style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
      >
        <button type="button" onClick={safeBack} className="p-2 -ml-1 active:scale-90 transition-transform">
          <ArrowLeft size={24} className="text-gray-800" />
        </button>
        <h1 className="text-lg font-black text-gray-900">Your Reviews</h1>
      </div>

      <div className="p-4">
        {loading ? (
          <div className="flex justify-center py-20">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : reviews.length > 0 ? (
          <div className="space-y-4">
            {reviews.map((review) => (
              <motion.div 
                key={review.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white p-5 rounded-[1.5rem] shadow-soft border border-gray-100"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-1">
                    {[...Array(5)].map((_, i) => (
                      <Star 
                        key={i} 
                        size={14} 
                        className={i < review.rating ? 'text-yellow-500 fill-yellow-500' : 'text-gray-200'} 
                      />
                    ))}
                  </div>
                  <button 
                    onClick={() => {
                      setItemToDelete(review.id);
                      setIsDeleteModalOpen(true);
                    }}
                    className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
                <h4 className="text-sm font-black text-gray-900 mb-1">
                  {review.itemName || (review as any).dishName || 'Ordered Item'}
                </h4>
                <p className="text-xs text-gray-500 leading-relaxed italic">"{review.comment}"</p>
                <div className="mt-3 pt-3 border-t border-gray-50 flex justify-between items-center">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                    {formatDate(review.createdAt)}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="h-[70vh] flex flex-col items-center justify-center text-center p-8">
            <div className="w-32 h-32 bg-yellow-50 rounded-full flex items-center justify-center mb-6">
              <Star size={48} className="text-yellow-500 fill-yellow-500" />
            </div>
            <h3 className="text-lg font-black text-gray-800">No reviews yet</h3>
            <p className="text-sm text-gray-500 mt-2">Share your experience with others by reviewing your orders!</p>
            <button 
              onClick={() => navigate('/orders')}
              className="mt-8 bg-primary text-white px-8 py-4 rounded-2xl font-black text-sm uppercase tracking-widest shadow-xl shadow-primary/20 active:scale-95 transition-all"
            >
              Go to Orders
            </button>
          </div>
        )}
      </div>
      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {isDeleteModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsDeleteModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative bg-white w-full max-w-xs rounded-[2rem] p-8 text-center shadow-2xl"
            >
              <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-6">
                <Trash2 size={32} className="text-red-500" />
              </div>
              <h3 className="text-xl font-black text-gray-900 mb-2">Delete Review?</h3>
              <p className="text-sm text-gray-500 mb-8 leading-relaxed">
                Are you sure you want to delete this review? This action cannot be undone.
              </p>
              <div className="flex flex-col gap-3">
                <button 
                  onClick={confirmDelete}
                  className="w-full bg-red-600 text-white py-4 rounded-2xl font-black text-sm uppercase tracking-widest shadow-lg shadow-red-200 active:scale-95 transition-all"
                >
                  Delete Now
                </button>
                <button 
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="w-full bg-gray-50 text-gray-500 py-4 rounded-2xl font-black text-sm uppercase tracking-widest active:scale-95 transition-all"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Reviews;
