import React from 'react';
import { Order } from '../types';
import { Printer, Share2, X } from 'lucide-react';
import { motion } from 'motion/react';
import { formatTime, formatDate } from '../lib/dateUtils';
import { useAppContext } from '../context/AppContext';
import { toast } from 'sonner';

interface InvoiceProps {
  order: Order;
  onClose: () => void;
}

const Invoice: React.FC<InvoiceProps> = ({ order, onClose }) => {
  const { shopSettings } = useAppContext();

  const itemsSubtotal = order.items.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 1),
    0
  );
  const subtotal = Number.isFinite(Number(order.subtotal)) ? Number(order.subtotal) : itemsSubtotal;
  const deliveryFee = Number(order.deliveryFee) || 0;
  const handlingFee = Number(order.handlingFee) || 0;
  const smallCartFee = Number(order.smallCartFee) || 0;
  const proFee = Number((order as any).proFee) || 0;
  const donationAmount = Number(order.donationAmount) || 0;
  const discount = Number(order.discount) || 0;
  const total = Number.isFinite(Number(order.total))
    ? Number(order.total)
    : subtotal - discount + deliveryFee + handlingFee + smallCartFee + proFee + donationAmount;

  const isCancelled = order.status === 'cancelled';
  const isPaid = !isCancelled && (order.paymentStatus === 'paid' || order.status === 'delivered');

  const handlePrint = () => window.print();

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/invoice/${order.id}`;
    const shareText = `Zypto Invoice #${order.id.slice(-8).toUpperCase()} — ₹${total.toFixed(2)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: shareText, text: shareText, url: shareUrl });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        toast.success('Invoice link copied');
      }
    } catch {
      // User dismissed share dialog
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[200] bg-black/70 backdrop-blur-sm flex items-start sm:items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0"
    >
      <motion.div
        initial={{ scale: 0.96, y: 12 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.96, y: 12 }}
        className="bg-bg-card w-full max-w-xl rounded-3xl overflow-hidden shadow-2xl border border-border-subtle my-auto print:shadow-none print:border-none print:rounded-none"
      >
        <div className="px-5 py-3.5 border-b border-border-subtle bg-bg-sub/60 flex items-center justify-between print:hidden">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-bg-card border border-border-subtle rounded-xl text-xs font-bold text-text-primary hover:border-border-strong active:scale-95 transition-all"
            >
              <Printer size={15} />
              <span>Print / PDF</span>
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-2 px-3 py-2 bg-bg-card border border-border-subtle rounded-xl text-xs font-bold text-text-primary hover:border-border-strong active:scale-95 transition-all"
            >
              <Share2 size={15} />
              <span>Share</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 text-text-muted hover:text-text-primary rounded-xl active:scale-95 transition-all"
          >
            <X size={20} />
          </button>
        </div>

        <div id="invoice-content" className="p-6 sm:p-8 bg-bg-card text-text-primary space-y-6">
          <div className="flex flex-wrap justify-between items-start gap-4 pb-5 border-b border-border-subtle">
            <div>
              <div className="flex items-center gap-2.5">
                {shopSettings?.logoImage && (
                  <img src={shopSettings.logoImage} alt="Logo" className="w-8 h-8 object-contain rounded-lg" />
                )}
                <h1 className="text-2xl font-black italic tracking-tight text-text-primary">
                  {shopSettings?.shopName || 'Zypto.'}
                </h1>
              </div>
              <p className="text-xs text-text-secondary mt-1.5">
                {shopSettings?.shopAddress || 'Sherghati, Bihar 824211'}
              </p>
              <p className="text-xs text-text-muted mt-0.5">
                {shopSettings?.shopPhone || '+91 9234999121'} • {shopSettings?.contactEmail || 'ashrafsobaan@gmail.com'}
              </p>
            </div>
            <div className="sm:text-right">
              <h2 className="text-lg font-black uppercase tracking-tight text-text-primary">Invoice</h2>
              <p className="text-xs font-bold text-text-secondary mt-0.5">#{order.id.slice(-8).toUpperCase()}</p>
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
              <p className="text-[10px] font-black uppercase tracking-widest text-text-muted mb-1.5">Order Info</p>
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
                      <td className="py-3 pr-3">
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
                      <td className="text-center py-3 text-text-secondary">{qty}</td>
                      <td className="text-right py-3 text-text-secondary whitespace-nowrap">₹{unit.toFixed(2)}</td>
                      <td className="text-right py-3 font-semibold text-text-primary whitespace-nowrap">
                        ₹{(unit * qty).toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="border-t border-border-subtle pt-4 space-y-2 text-sm max-w-xs ml-auto w-full">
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
              <span className="text-xl font-black text-text-primary">₹{total.toFixed(2)}</span>
            </div>
          </div>

          <div className="pt-4 border-t border-dashed border-border-subtle text-center">
            <p className="text-xs font-semibold text-text-secondary">Thank you for ordering with Zypto.</p>
            <p className="text-[11px] text-text-muted mt-0.5">Computer-generated receipt • No signature required.</p>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default Invoice;
