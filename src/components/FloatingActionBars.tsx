import React, { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronRight, Truck, PackageCheck, Clock, ShoppingBag } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import CartBar from './CartBar';

const INACTIVE_STATUSES = new Set(['delivered', 'cancelled', 'declined', 'completed', 'rejected']);

function getOrderStatusMeta(status: string, isHindi: boolean) {
  const s = (status || '').toLowerCase();
  if (s.includes('out') || s.includes('picked') || s.includes('way') || s.includes('transit')) {
    return {
      label: isHindi ? 'रास्ते में है' : 'Out for delivery',
      icon: Truck,
    };
  }
  if (s.includes('ready') || s.includes('packed')) {
    return {
      label: isHindi ? 'ऑर्डर तैयार है' : 'Packed & ready',
      icon: PackageCheck,
    };
  }
  if (s.includes('accept') || s.includes('prepar') || s.includes('confirm')) {
    return {
      label: isHindi ? 'तैयार हो रहा है' : 'Preparing order',
      icon: ShoppingBag,
    };
  }
  return {
    label: isHindi ? 'ऑर्डर प्राप्त हुआ' : 'Order placed',
    icon: Clock,
  };
}

interface FloatingActionBarsProps {
  showNav: boolean;
}

const FloatingActionBars: React.FC<FloatingActionBarsProps> = ({ showNav }) => {
  const { orders, language } = useAppContext();
  const location = useLocation();
  const navigate = useNavigate();
  const isHindi = language === 'hindi';

  const pathname = location.pathname;

  const hideCartBarOn = ['/cart', '/checkout', '/orders/', '/login', '/admin', '/delivery', '/invoice', '/shop-dashboard'];
  const hideOrderBarOn = ['/orders', '/checkout', '/login', '/admin', '/delivery', '/invoice', '/shop-dashboard'];

  const showCartBar = !hideCartBarOn.some((p) => pathname.startsWith(p));
  const showOrderBar = !hideOrderBarOn.some((p) => pathname.startsWith(p));

  const activeOrders = useMemo(() => {
    return (orders || []).filter((o: any) => {
      const s = String(o.status || '').toLowerCase();
      return s && !INACTIVE_STATUSES.has(s);
    });
  }, [orders]);

  const activeOrder = activeOrders[0];
  const extraCount = Math.max(0, activeOrders.length - 1);

  if (!showCartBar && !showOrderBar) return null;

  const statusMeta = activeOrder ? getOrderStatusMeta(activeOrder.status, isHindi) : null;
  const StatusIcon = statusMeta?.icon || Truck;

  return (
    <div
      className="fixed left-4 right-4 z-[105] max-w-md mx-auto pointer-events-none flex flex-col gap-2"
      style={{
        bottom: showNav
          ? 'calc(4.75rem + env(safe-area-inset-bottom, 0px))'
          : 'calc(1rem + env(safe-area-inset-bottom, 0px))',
      }}
    >
      {/* Floating Live Active Order Bar */}
      <AnimatePresence>
        {showOrderBar && activeOrder && statusMeta && (
          <motion.div
            key={`floating-order-${activeOrder.id}`}
            initial={{ y: 40, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="pointer-events-auto w-full"
          >
            <motion.button
              type="button"
              whileTap={{ scale: 0.975 }}
              onClick={() => navigate(`/orders/${activeOrder.id}`)}
              className="w-full bg-bg-card/95 backdrop-blur-md border border-accent/35 rounded-2xl py-2.5 px-3.5 shadow-lg shadow-black/10 flex items-center justify-between gap-3 text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-accent/10 text-accent flex items-center justify-center shrink-0 relative">
                  <span className="w-2.5 h-2.5 bg-accent rounded-full absolute -top-0.5 -right-0.5 animate-ping opacity-70" />
                  <span className="w-2.5 h-2.5 bg-accent rounded-full absolute -top-0.5 -right-0.5 border border-white" />
                  <StatusIcon size={17} />
                </div>
                <div className="min-w-0 leading-tight">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-text-primary truncate">
                      {statusMeta.label}
                    </span>
                    {extraCount > 0 && (
                      <span className="text-[10px] font-bold text-accent bg-accent/10 px-1.5 py-0.5 rounded shrink-0">
                        +{extraCount}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-text-secondary truncate mt-0.5">
                    {activeOrder.shopName || (isHindi ? 'लाइव ऑर्डर' : 'Live order')}
                    {activeOrder.otp ? ` • OTP ${activeOrder.otp}` : ''}
                    {activeOrder.total ? ` • ₹${activeOrder.total}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-0.5 shrink-0 pl-1">
                <span className="text-[11px] font-bold text-accent uppercase tracking-wide">
                  {isHindi ? 'देखें' : 'Track'}
                </span>
                <ChevronRight size={15} strokeWidth={2.5} className="text-accent" />
              </div>
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Cart Bar */}
      {showCartBar && <CartBar embedded />}
    </div>
  );
};

export default FloatingActionBars;
