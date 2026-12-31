import React from 'react';
import { NavLink } from 'react-router-dom';
import { Home, Search, ShoppingBag, ClipboardList } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAppContext } from '../context/AppContext';
import { cn } from '../lib/utils';

const BottomNav: React.FC = () => {
  const { cart, language } = useAppContext();
  const isHindi = language === 'hindi';
  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  const navItems = [
    { icon: Home, label: isHindi ? 'होम' : 'Home', path: '/' },
    { icon: Search, label: isHindi ? 'खोजें' : 'Search', path: '/search' },
    { icon: ClipboardList, label: isHindi ? 'ऑर्डर' : 'Orders', path: '/orders' },
    { icon: ShoppingBag, label: isHindi ? 'कार्ट' : 'Cart', path: '/cart', badge: cartCount },
  ];

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 bg-bg-glass backdrop-blur-xl border-t border-border-subtle px-4 pt-2 flex justify-around items-center z-[110] max-w-md mx-auto shadow-[0_-4px_20px_rgba(0,0,0,0.04)]"
      style={{ paddingBottom: 'calc(0.55rem + env(safe-area-inset-bottom, 0px))' }}
    >
      {navItems.map((item) => (
        <NavLink
          key={item.path}
          to={item.path}
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center justify-center gap-1 min-w-[64px] min-h-[44px] py-1 transition-colors relative',
              isActive ? 'text-text-primary' : 'text-text-muted hover:text-text-secondary'
            )
          }
        >
          {({ isActive }) => (
            <>
              <motion.div
                whileTap={{ scale: 0.86 }}
                animate={{ scale: isActive ? 1.06 : 1 }}
                transition={{ type: 'spring', stiffness: 520, damping: 28 }}
                className="relative"
              >
                <item.icon size={20} strokeWidth={isActive ? 2.4 : 1.8} />
                <AnimatePresence>
                  {item.badge !== undefined && item.badge > 0 && (
                    <motion.span
                      key={item.badge}
                      initial={{ scale: 0.55, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.55, opacity: 0 }}
                      transition={{ type: 'spring', stiffness: 560, damping: 22 }}
                      className="absolute -top-1.5 -right-2.5 bg-accent text-white text-[10px] font-black rounded-full min-w-[16px] h-4 px-1 flex items-center justify-center border border-white tabular-nums"
                    >
                      {item.badge}
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.div>
              <span className={cn('text-[10px] leading-none', isActive ? 'font-bold' : 'font-medium')}>
                {item.label}
              </span>
              {isActive && (
                <motion.span
                  layoutId="bottom-nav-active-pill"
                  transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                  className="w-5 h-0.5 bg-accent rounded-full mt-0.5"
                />
              )}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
};

export default BottomNav;
