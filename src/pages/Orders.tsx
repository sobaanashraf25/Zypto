import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ShoppingBag, ChevronRight, Clock, CheckCircle2, Truck, XCircle, Star, X, Phone, FileText, Shield } from 'lucide-react';
import { formatDate, safeGetDate } from '../lib/dateUtils';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { OrderStatus, Order } from '../types';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { toast } from 'sonner';
import { useAppContext } from '../context/AppContext';
import Invoice from '../components/Invoice';
import PageTutorial from '../components/PageTutorial';
import { useBackHandler, useSafeBack } from '../lib/backHandler';
import { updateOrderStatusWithInventorySync } from '../lib/inventory';

const Orders: React.FC = () => {
  const { orders, user, profile, addReview, foodItems, addToCart } = useAppContext();
  const navigate = useNavigate();
  const safeBack = useSafeBack('/');
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [selectedOrderForInvoice, setSelectedOrderForInvoice] = useState<Order | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [isCancellingId, setIsCancellingId] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [deliveryRating, setDeliveryRating] = useState(5);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useBackHandler(Boolean(selectedOrderForInvoice), () => {
    setSelectedOrderForInvoice(null);
    return true;
  });

  useBackHandler(Boolean(selectedOrder) && !selectedOrderForInvoice, () => {
    setSelectedOrder(null);
    return true;
  });

  const handleReorder = (order: Order) => {
    let addedCount = 0;
    let missingCount = 0;
    order.items.forEach((item) => {
      const fullItem = foodItems.find((fi) => fi.id === item.id);
      if (fullItem && fullItem.stock !== 0 && fullItem.available !== false) {
        const qty = Math.max(1, Number(item.quantity) || 1);
        for (let q = 0; q < qty; q++) {
          addToCart(
            fullItem,
            item.selectedVariant || undefined,
            item.specialInstructions || undefined,
            item.selectedExtras || undefined
          );
        }
        addedCount += 1;
      } else {
        missingCount += 1;
      }
    });
    if (addedCount > 0) {
      toast.success(
        missingCount > 0
          ? `Added available items (${missingCount} unavailable)`
          : 'All items added to cart!'
      );
      navigate('/cart');
    } else {
      toast.error('Items in this order are currently unavailable');
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    setIsCancellingId(orderId);
    try {
      await updateOrderStatusWithInventorySync(orderId, 'cancelled');
      toast.success('Order cancelled');
      setConfirmCancelId(null);
    } catch {
      toast.error('Could not cancel order right now');
    } finally {
      setIsCancellingId(null);
    }
  };

  const getStatusColor = (status: OrderStatus) => {
    switch (status) {
      case 'pending': return 'text-orange-500 bg-orange-50';
      case 'accepted':
      case 'preparing': return 'text-blue-500 bg-blue-50';
      case 'out-for-delivery': return 'text-purple-500 bg-purple-50';
      case 'delivered': return 'text-green-500 bg-green-50';
      case 'cancelled': return 'text-red-500 bg-red-50';
      default: return 'text-gray-500 bg-gray-50';
    }
  };

  const getStatusIcon = (status: OrderStatus) => {
    switch (status) {
      case 'pending': return Clock;
      case 'preparing': return ShoppingBag;
      case 'out-for-delivery': return Truck;
      case 'delivered': return CheckCircle2;
      case 'cancelled': return XCircle;
      default: return Clock;
    }
  };

  const handleSubmitReview = async () => {
    if (!user || !selectedOrder) return;
    setIsSubmitting(true);
    try {
      // For simplicity, we review the first item in the order
      const firstItem = selectedOrder.items[0];
      if (!firstItem) {
        toast.error('No items found in this order');
        return;
      }
      
      const success = await addReview(
        firstItem.id,
        firstItem.name,
        rating,
        deliveryRating,
        comment,
        selectedOrder.id
      );
      
      if (success) {
        setSelectedOrder(null);
        setComment('');
        setRating(5);
        setDeliveryRating(5);
      }
    } catch (error) {
      console.error('Error in handleSubmitReview:', error);
      toast.error('Failed to submit review');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-bg-main min-h-screen pb-40 max-w-md mx-auto transition-colors duration-300">
      <div
        className="sticky top-0 z-50 bg-bg-glass backdrop-blur-xl border-b border-border-subtle px-4 py-6 flex items-center gap-4"
        style={{ paddingTop: 'calc(1.25rem + env(safe-area-inset-top, 0px))' }}
      >
        <motion.button 
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={safeBack} 
          aria-label="Go back"
          className="p-3 bg-bg-elevated text-text-primary rounded-2xl shadow-soft hover:shadow-medium transition-all"
        >
          <ArrowLeft size={24} />
        </motion.button>
        <div className="flex flex-col">
          <h1 className="text-xl font-black text-text-primary tracking-tight uppercase">My Orders</h1>
          <span className="text-[10px] font-black text-text-muted uppercase tracking-[0.2em]">{orders.length} TOTAL RECORDS</span>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {orders.length > 0 ? (
          [...orders].sort((a, b) => safeGetDate(b.createdAt).getTime() - safeGetDate(a.createdAt).getTime()).map((order) => {
            const StatusIcon = getStatusIcon(order.status);
            const statusStyle = getStatusColor(order.status);
            return (
              <motion.div 
                key={order.id}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-bg-card rounded-[2.5rem] p-8 shadow-large border border-border-subtle relative overflow-hidden group"
              >
                <div className="flex justify-between items-start mb-6">
                  <div className="flex items-center gap-4">
                    <div className={cn("p-4 rounded-3xl shadow-soft transition-transform group-hover:scale-110", statusStyle)}>
                      <StatusIcon size={24} />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-text-primary uppercase tracking-tight">
                        Order #{order.id.slice(-6).toUpperCase()}
                      </h3>
                      <p className="text-[10px] font-black text-text-muted uppercase tracking-[0.25em] mt-1.5 opacity-60">
                        {formatDate(order.createdAt)}
                      </p>
                    </div>
                  </div>
                  <div className={cn("px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border shadow-soft", statusStyle)}>
                    {order.status}
                  </div>
                </div>

                <div className="border-t-2 border-dashed border-border-subtle pt-6 mb-8">
                  <div className="flex flex-col gap-2">
                    <span className="text-[10px] font-black text-text-muted uppercase tracking-[0.25em] opacity-40">Items Summary</span>
                    <p className="text-xs font-black text-text-secondary line-clamp-2 leading-relaxed uppercase tracking-tight">
                      {order.items.map(item => `${item.quantity} x ${item.name}`).join(', ')}
                    </p>
                  </div>
                </div>

                <div className="flex items-end justify-between gap-6">
                  <div className="flex flex-col">
                    <span className="text-[10px] font-black text-text-muted uppercase tracking-[0.25em] mb-1">Total Paid</span>
                    <span className="text-2xl font-black text-text-primary tracking-tighter">₹{order.total}</span>
                  </div>
                  
                  <div className="flex flex-wrap gap-2 justify-end">
                    {order.status === 'delivered' && (
                      <button 
                        onClick={() => setSelectedOrder(order)}
                        className="flex items-center gap-2 text-yellow-500 text-[10px] font-black uppercase tracking-widest bg-yellow-500/10 px-4 py-2.5 rounded-2xl border border-yellow-500/20 active:scale-95 transition-all shadow-soft"
                      >
                        Rate <Star size={14} className="fill-yellow-500" />
                      </button>
                    )}
                    <button 
                      onClick={() => handleReorder(order)}
                      className="flex items-center gap-2 text-green-500 text-[10px] font-black uppercase tracking-widest bg-green-500/10 px-4 py-2.5 rounded-2xl border border-green-500/20 active:scale-95 transition-all shadow-soft"
                    >
                      Repeat <ShoppingBag size={14} />
                    </button>
                    <button 
                      onClick={() => setSelectedOrderForInvoice(order)}
                      className="flex items-center gap-2 text-blue-500 text-[10px] font-black uppercase tracking-widest bg-blue-500/10 px-4 py-2.5 rounded-2xl border border-blue-500/20 active:scale-95 transition-all shadow-soft"
                    >
                      Invoice <FileText size={14} />
                    </button>
                    {order.status === 'pending' && (
                      confirmCancelId === order.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isCancellingId === order.id}
                            onClick={() => handleCancelOrder(order.id)}
                            className="text-[10px] font-black uppercase tracking-wider bg-red-600 text-white px-3 py-2.5 rounded-2xl active:scale-95 transition-all"
                          >
                            {isCancellingId === order.id ? '...' : 'Confirm Cancel'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(null)}
                            className="text-[10px] font-black uppercase tracking-wider bg-gray-100 text-gray-700 px-3 py-2.5 rounded-2xl active:scale-95 transition-all"
                          >
                            Keep
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(order.id)}
                          className="flex items-center gap-1.5 text-red-600 text-[10px] font-black uppercase tracking-widest bg-red-50 px-4 py-2.5 rounded-2xl border border-red-200 active:scale-95 transition-all"
                        >
                          Cancel <XCircle size={14} />
                        </button>
                      )
                    )}
                    <button 
                      onClick={() => navigate(`/orders/${order.id}`)}
                      className="flex items-center gap-2 text-primary text-[10px] font-black uppercase tracking-widest bg-primary/10 px-4 py-2.5 rounded-2xl border border-primary/20 active:scale-95 transition-all shadow-soft"
                    >
                      Track <ChevronRight size={16} strokeWidth={3} />
                    </button>
                  </div>
                </div>

                {['preparing', 'packed', 'at-store', 'out-for-delivery'].includes(order.status) && order.otp && (
                  <div className="mt-6 bg-primary/5 rounded-3xl p-6 border border-primary/10 flex flex-col items-center justify-center gap-2">
                    <span className="text-[10px] font-black text-primary uppercase tracking-[0.3em]">Delivery OTP</span>
                    <span className="text-3xl font-black text-primary tracking-[0.5em] ml-2 italic">{order.otp}</span>
                    <p className="text-[8px] font-black text-text-muted uppercase tracking-widest mt-1 opacity-50 text-center">Share this only with the delivery partner upon arrival</p>
                  </div>
                )}

                {order.status === 'out-for-delivery' && order.deliveryPartnerPhone && (
                  <motion.a 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    href={`tel:${order.deliveryPartnerPhone}`}
                    className="mt-6 w-full flex items-center justify-center gap-3 bg-green-500 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-[0.2em] shadow-large shadow-green-500/20 active:scale-[0.98] transition-all"
                  >
                    <Phone size={18} /> Call Delivery Partner
                  </motion.a>
                )}
              </motion.div>
            );
          })
        ) : (
          <div className="h-[70vh] flex flex-col items-center justify-center text-center p-10">
            <div className="w-40 h-40 bg-bg-sub/50 rounded-full flex items-center justify-center mb-8 shadow-inner relative">
              <ShoppingBag size={72} className="text-text-muted opacity-10" />
              <motion.div
                animate={{ y: [0, -10, 0] }}
                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                className="absolute"
              >
                <ShoppingBag size={56} className="text-text-muted opacity-40" />
              </motion.div>
            </div>
            <h3 className="text-2xl font-black text-text-primary tracking-tight">No orders yet</h3>
            <p className="text-sm text-text-muted mt-3 font-medium leading-relaxed max-w-[240px] mx-auto">Looks like you haven't ordered anything yet. Start shopping now!</p>
            <button 
              onClick={() => navigate('/')}
              className="mt-10 bg-accent text-white px-10 py-4 rounded-2xl font-bold shadow-lg shadow-accent/20 active:scale-95 transition-all text-sm uppercase tracking-widest"
            >
              Start Shopping
            </button>
          </div>
        )}
        
        {orders.length > 0 && <PageTutorial pageName="orders" />}
      </div>

      {/* Review Modal */}
      <AnimatePresence>
        {selectedOrder && (
          <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedOrder(null)}
              className="absolute inset-0 bg-black/80 backdrop-blur-xl"
            />
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="relative w-full max-w-md bg-bg-card rounded-t-[3.5rem] sm:rounded-[4rem] p-10 pb-12 shadow-2xl border-t border-border-glass"
            >
              <div className="w-12 h-1.5 bg-bg-sub rounded-full mx-auto mb-10" />
              
              <div className="flex justify-between items-center mb-8">
                <div className="flex flex-col">
                  <h2 className="text-2xl font-black text-text-primary tracking-tight uppercase">Rate Experience</h2>
                  <span className="text-[10px] font-black text-text-muted uppercase tracking-[0.2em] mt-1">Order #{selectedOrder.id.slice(-6).toUpperCase()}</span>
                </div>
                <button 
                  onClick={() => setSelectedOrder(null)} 
                  className="p-3 bg-bg-sub text-text-primary rounded-2xl shadow-soft border border-border-subtle active:scale-90 transition-all font-black"
                >
                  <X size={24} />
                </button>
              </div>

              <div className="mb-10">
                <label className="block text-[10px] font-black text-text-muted uppercase tracking-[0.25em] mb-4 text-center">Rate Items</label>
                <div className="flex justify-center gap-3 mb-8">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button 
                      key={s} 
                      onClick={() => setRating(s)}
                      className="p-2 group active:scale-90 transition-transform"
                    >
                      <Star 
                        size={32} 
                        className={cn(
                          "transition-all duration-300",
                          s <= rating ? 'text-yellow-500 fill-yellow-500 drop-shadow-[0_0_10px_rgba(234,179,8,0.3)] scale-110' : 'text-text-muted opacity-20'
                        )} 
                      />
                    </button>
                  ))}
                </div>

                <label className="block text-[10px] font-black text-text-muted uppercase tracking-[0.25em] mb-4 text-center">Rate Delivery Experience</label>
                <div className="flex justify-center gap-3 mb-8">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button 
                      key={s} 
                      onClick={() => setDeliveryRating(s)}
                      className="p-2 group active:scale-90 transition-transform"
                    >
                      <Truck 
                        size={32} 
                        className={cn(
                          "transition-all duration-300",
                          s <= deliveryRating ? 'text-blue-500 fill-blue-500 drop-shadow-[0_0_10px_rgba(59,130,246,0.3)] scale-110' : 'text-text-muted opacity-20'
                        )} 
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <label className="block text-[10px] font-black text-text-muted uppercase tracking-[0.25em] ml-2">Your Detailed Feedback</label>
                <textarea 
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Tell us everything about the taste, portion and delivery..."
                  className="w-full bg-bg-sub border-2 border-border-subtle rounded-3xl p-6 text-sm font-black text-text-primary outline-none focus:border-primary/40 min-h-[160px] resize-none transition-all placeholder:text-text-muted shadow-inner"
                />
              </div>

              <button 
                onClick={handleSubmitReview}
                disabled={isSubmitting || !comment.trim()}
                className="w-full mt-10 bg-primary text-white py-6 rounded-[2.5rem] font-black text-sm uppercase tracking-[0.25em] shadow-large shadow-primary/30 active:scale-95 disabled:opacity-50 disabled:scale-100 transition-all"
              >
                {isSubmitting ? 'SECURELY SAVING...' : 'POST REVIEW'}
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedOrderForInvoice && (
          <Invoice order={selectedOrderForInvoice} onClose={() => setSelectedOrderForInvoice(null)} />
        )}
      </AnimatePresence>
    </div>
  );
};

export default Orders;
