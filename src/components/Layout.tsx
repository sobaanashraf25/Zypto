import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import BottomNav from './BottomNav';
import Header from './Header';
import Footer from './Footer';
import FloatingActionBars from './FloatingActionBars';

const Layout: React.FC = () => {
  const location = useLocation();
  const hideNavOn = ['/checkout', '/login', '/admin', '/delivery', '/cart', '/orders/'];
  const hideHeaderOn = ['/checkout', '/cart', '/orders/', '/delivery/', '/search'];
  
  const showNav = !hideNavOn.some(path => location.pathname.startsWith(path));
  const showHeader = !hideHeaderOn.some(path => location.pathname.startsWith(path));

  const [isNavVisible, setIsNavVisible] = React.useState(true);
  const lastScrollY = React.useRef(0);

  React.useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      const shouldBeVisible = currentScrollY <= lastScrollY.current || currentScrollY <= 50;
      
      if (shouldBeVisible !== isNavVisible) {
        setIsNavVisible(shouldBeVisible);
      }
      lastScrollY.current = currentScrollY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isNavVisible]);

  return (
    <div className="flex flex-col min-h-screen bg-bg-main transition-colors duration-300 relative overflow-x-clip">
      {showHeader && <Header />}
      <main className="flex-1 w-full max-w-md mx-auto bg-bg-card shadow-2xl relative border-x border-border-subtle/50">
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0.85, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
        >
          <Outlet />
        </motion.div>
        <Footer />
      </main>
      <FloatingActionBars showNav={showNav && isNavVisible} />
      <AnimatePresence>
        {showNav && (
          <motion.div 
            initial={{ y: 0 }}
            animate={{ y: isNavVisible ? 0 : 100 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="max-w-md mx-auto w-full fixed bottom-0 left-0 right-0 z-50 pointer-events-none"
          >
            <div className="pointer-events-auto">
              <BottomNav />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Layout;
