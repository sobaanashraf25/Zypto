import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { Order } from '../types';
import { Printer, ArrowLeft, Share2 } from 'lucide-react';
import { motion } from 'motion/react';
import { formatDate, formatTime } from '../lib/dateUtils';
import { useAppContext } from '../context/AppContext';
import { useSafeBack } from '../lib/backHandler';
import { toast } from 'sonner';

const InvoicePage: React.FC = () => {
  const { orderId } = useParams<{ orderId: string }>();
  const { shopSettings } = useAppContext();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const safeBack = useSafeBack('/orders');

  useEffect(() => {
    const fetchOrder = async () => {
      if (!orderId) {
        setError('Invalid invoice link.');
        setLoading(false);
        return;
      }
      try {
        const docRef = doc(db, 'orders', orderId);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setOrder({ id: docSnap.id, ...docSnap.data() } as Order);
        } else {
          setError('Order receipt not found.');
        }
      } catch (err: any) {
        console.error('Error fetching order:', err);
        if (err.code === 'permission-denied') {
          setError('Please sign in with the account that placed this order to view the receipt.');
        } else {
          setError('Could not load receipt. Please try again.');
        }
      } finally {
        setLoading(false);
      }
    };
    fetchOrder();
  }, [orderId]);

  const handlePrint = () => window.print();

  const handleShare = async () => {
    if (!order) return;
    const shareUrl = window.location.href;
    const shareText = `Zypto Invoice #${order.id.slice(-8).toUpperCase()} — ₹${Number(order.total || 0).toFixed(2)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: shareText, text: shareText, url: shareUrl });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        toast.success('Invoice link copied');
      }
    } catch {
      // User cancelled share dialog
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg-main text-xs font-bold uppercase tracking-widest text-text-muted">
        Loading Invoice...
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-bg-main">
        <div className="bg-bg-card border border-border-subtle rounded-3xl p-8 max-w-sm w-full shadow-soft space-y-4">
          <h1 className="text-lg font-black text-text-primary">Receipt Unavailable</h1>
          <p className="text-sm text-text-secondary">{error || 'Invoice not found.'}</p>
          <div className="flex flex-col gap-2 pt-2">
            <button
              onClick={() => navigate('/login')}
              className="w-full bg-text-primary text-white py-3 rounded-xl font-bold text-xs uppercase tracking-wider active:scale-95 transition-transform"
            >
              Sign In
            </button>
            <button
              onClick={() => navigate('/')}
              className="w-full bg-bg-sub text-text-primary py-3 rounded-xl font-bold text-xs uppercase tracking-wider active:scale-95 transition-transform"
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  const itemsSubtotal = order.items.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 1),
    0
  );
  const subtotal = Number.isFinite(Number(order.subtotal)) ? Number(order.subtotal) : itemsSubtotal;
  const deliveryFee = Number(order.deliveryFee) || 0;
  const handlingFee = Number(order.handlingFee) || 0;
  const smallCartFee = Number(order.smallCartFee) || 0;
  const platformFee = Number(order.platformFee) || 0;
  const packagingFee = Number(order.packagingFee) || 0;
  const surgeFee = Number(order.surgeFee) || 0;
  const rainFee = Number(order.rainFee) || 0;
  const convenienceFee = Number(order.convenienceFee) || 0;
  const codCharge = Number(order.codCharge) || 0;
  const taxPercentage = Number(order.taxPercentage) || 0;
  const taxAmount = Number(order.taxAmount) || 0;
  const proFee = Number(order.proFee) || 0;
  const donationAmount = Number(order.donationAmount) || 0;
  const discount = Number(order.discount) || 0;
  const total = Number.isFinite(Number(order.total))
    ? Number(order.total)
    : subtotal -
      discount +
      deliveryFee +
      handlingFee +
      smallCartFee +
      platformFee +
      packagingFee +
      surgeFee +
      rainFee +
      convenienceFee +
      codCharge +
      taxAmount +
      proFee +
      donationAmount;

  const isCancelled = order.status === 'cancelled';
  const isPaid = !isCancelled && (order.paymentStatus === 'paid' || order.status === 'delivered');

  return (
    <div
      className="min-h-screen bg-bg-main p-4 md:p-8 print:bg-white print:p-0"
      style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
    >
      <div className="max-w-2xl mx-auto mb-5 flex items-center justify-between gap-2 print:hidden">
        <button
          type="button"
          onClick={safeBack}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-bg-card border border-border-subtle rounded-xl text-xs font-bold text-text-primary shadow-soft active:scale-95 transition-transform"
        >
          <ArrowLeft size={16} />
          <span>Back</span>
        </button>
        <div className="flex items-center gap-2">
          <button
            onClick={handleShare}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-bg-card border border-border-subtle rounded-xl text-xs font-bold text-text-primary shadow-soft active:scale-95 transition-transform"
          >
            <Share2 size={15} />
            <span>Share</span>
          </button>
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-text-primary text-white rounded-xl text-xs font-bold shadow-soft active:scale-95 transition-transform"
          >
            <Printer size={16} />
            <span>Print</span>
          </button>
        </div>
      </div>

      <motion.div
        initial={{ y: 12, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="max-w-2xl mx-auto bg-bg-card border border-border-subtle rounded-3xl p-6 sm:p-10 shadow-medium space-y-7 print:shadow-none print:border-none print:p-0 print:rounded-none"
      >
        <div className="flex flex-wrap justify-between items-start gap-4 pb-6 border-b border-border-subtle">
          <div>
            <div className="flex items-center gap-3">
              <img
                src="/zypto-logo.png"
                alt="Zypto Logo"
                className="w-11 h-11 object-contain rounded-full shrink-0"
              />
              <h1 className="text-3xl font-black italic tracking-tight text-text-primary">
                {shopSettings?.shopName || 'Zypto.'}
              </h1>
            </div>
            <p className="text-xs text-text-secondary mt-2">
              {shopSettings?.shopAddress || 'Sherghati, Bihar 824211'}
            </p>
            <p className="text-xs text-text-muted mt-0.5">
              {shopSettings?.shopPhone || '+91 9234999121'} • {shopSettings?.contactEmail || 'letszypto@gmail.com'}
            </p>
          </div>
          <div className="sm:text-right">
            <h2 className="text-xl font-black uppercase tracking-tight text-text-primary">Invoice</h2>
            <p className="text-xs font-bold text-text-secondary mt-1">#{order.id.slice(-8).toUpperCase()}</p>
            <p className="text-[11px] text-text-muted mt-1">
              {formatDate(order.createdAt)} • {formatTime(order.createdAt)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl bg-bg-sub/50 border border-border-subtle">
            <p className="text-[10px] font-black uppercase tracking-widest text-text-muted mb-1.5">Deliver To</p>
            <p className="text-sm font-bold text-text-primary">{order.userName || 'Customer'}</p>
            <p className="text-xs text-text-secondary mt-0.5 leading-relaxed">{order.address}</p>
            {order.userPhone && (
              <p className="text-xs font-semibold text-text-primary mt-1.5">{order.userPhone}</p>
            )}
          </div>
          <div className="p-4 rounded-2xl bg-bg-sub/50 border border-border-subtle sm:text-right">
            <p className="text-[10px] font-black uppercase tracking-widest text-text-muted mb-1.5">Payment &amp; Status</p>
            <p className={`text-sm font-black uppercase ${
              isCancelled ? 'text-red-600' : isPaid ? 'text-accent' : 'text-amber-600'
            }`}>
              {isCancelled ? 'Cancelled' : isPaid ? 'Paid' : 'Cash on Delivery'}
            </p>
            <p className="text-xs text-text-secondary mt-1">Shop: {order.shopName || 'Partner Shop'}</p>
            <p className="text-xs text-text-muted mt-0.5 capitalize">
              Status: {order.status.replace(/-/g, ' ')}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border-strong text-[11px] font-bold uppercase tracking-wider text-text-muted">
                <th className="text-left py-2.5">Item</th>
                <th className="text-center py-2.5">Qty</th>
                <th className="text-right py-2.5">Price</th>
                <th className="text-right py-2.5">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {order.items.map((item, idx) => {
                const qty = Number(item.quantity) || 1;
                const unit = Number(item.price) || 0;
                return (
                  <tr key={idx}>
                    <td className="py-3.5 pr-3">
                      <p className="font-semibold text-text-primary">{item.name}</p>
                      {item.selectedVariant && (
                        <p className="text-[11px] text-text-muted">{item.selectedVariant.name}</p>
                      )}
                      {item.selectedExtras && item.selectedExtras.length > 0 && (
                        <p className="text-[11px] text-text-muted">
                          + {item.selectedExtras.map((e) => e.name).join(', ')}
                        </p>
                      )}
                    </td>
                    <td className="text-center py-3.5 text-text-secondary">{qty}</td>
                    <td className="text-right py-3.5 text-text-secondary whitespace-nowrap">₹{unit.toFixed(2)}</td>
                    <td className="text-right py-3.5 font-semibold text-text-primary whitespace-nowrap">
                      ₹{(unit * qty).toFixed(2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="border-t border-border-subtle pt-5 space-y-2 text-sm max-w-xs ml-auto w-full">
          <div className="flex justify-between text-text-secondary">
            <span>Items Total</span>
            <span className="font-semibold text-text-primary">₹{subtotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-text-secondary">
            <span>Delivery Fee</span>
            <span className={`font-semibold ${deliveryFee === 0 ? 'text-accent' : 'text-text-primary'}`}>
              {deliveryFee === 0 ? 'FREE' : `₹${deliveryFee.toFixed(2)}`}
            </span>
          </div>
          {handlingFee > 0 && (
            <div className="flex justify-between text-text-secondary">
              <span>Handling Fee</span>
              <span className="font-semibold text-text-primary">₹{handlingFee.toFixed(2)}</span>
            </div>
          )}
          {smallCartFee > 0 && (
            <div className="flex justify-between text-text-secondary">
              <span>Small Cart Fee</span>
              <span className="font-semibold text-text-primary">₹{smallCartFee.toFixed(2)}</span>
            </div>
          )}
          {platformFee > 0 && (
            <div className="flex justify-between text-text-secondary">
              <span>Platform Fee</span>
              <span className="font-semibold text-text-primary">₹{platformFee.toFixed(2)}</span>
            </div>
          )}
          {packagingFee > 0 && (
            <div className="flex justify-between text-text-secondary">
              <span>Packaging Fee</span>
              <span className="font-semibold text-text-primary">₹{packagingFee.toFixed(2)}</span>
            </div>
          )}
          {surgeFee > 0 && (
            <div className="flex justify-between text-text-secondary">
              <span>Surge Fee</span>
              <span className="font-semibold text-text-primary">₹{surgeFee.toFixed(2)}</span>
            </div>
          )}
          {rainFee > 0 && (
            <div className="flex justify-between text-text-secondary">
              <span>Rain Fee</span>
              <span className="font-semibold text-text-primary">₹{rainFee.toFixed(2)}</span>
            </div>
          )}
          {convenienceFee > 0 && (
            <div className="flex justify-between text-text-secondary">
              <span>Convenience Fee</span>
              <span className="font-semibold text-text-primary">₹{convenienceFee.toFixed(2)}</span>
            </div>
          )}
          {codCharge > 0 && (
            <div className="flex justify-between text-text-secondary">
              <span>COD Charge</span>
              <span className="font-semibold text-text-primary">₹{codCharge.toFixed(2)}</span>
            </div>
          )}
          {taxAmount > 0 && (
            <div className="flex justify-between text-text-secondary">
              <span>Tax {taxPercentage > 0 ? `(${taxPercentage}%)` : ''}</span>
              <span className="font-semibold text-text-primary">₹{taxAmount.toFixed(2)}</span>
            </div>
          )}
          {proFee > 0 && (
            <div className="flex justify-between text-text-secondary">
              <span>Zypto Pro</span>
              <span className="font-semibold text-text-primary">₹{proFee.toFixed(2)}</span>
            </div>
          )}
          {donationAmount > 0 && (
            <div className="flex justify-between text-text-secondary">
              <span>Donation</span>
              <span className="font-semibold text-text-primary">₹{donationAmount.toFixed(2)}</span>
            </div>
          )}
          {discount > 0 && (
            <div className="flex justify-between text-accent">
              <span>Discount</span>
              <span className="font-semibold">-₹{discount.toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between items-baseline pt-3 border-t border-border-strong">
            <span className="font-black text-text-primary">{isPaid ? 'Total Paid' : 'Grand Total'}</span>
            <span className="text-2xl font-black text-text-primary">₹{total.toFixed(2)}</span>
          </div>
        </div>

        <div className="pt-5 border-t border-dashed border-border-subtle text-center">
          <p className="text-xs font-semibold text-text-secondary">Thank you for ordering with Zypto.</p>
          <p className="text-[11px] text-text-muted mt-0.5">Computer-generated receipt • No signature required.</p>
        </div>
      </motion.div>

      <style>{`
        @media print {
          body { background: white !important; }
          @page { margin: 1cm; }
        }
      `}</style>
    </div>
  );
};

export default InvoicePage;
