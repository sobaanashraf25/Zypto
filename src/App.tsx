import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Toaster, toast } from 'sonner';
import { useAppContext } from './context/AppContext';
import { playSound } from './lib/audio';
import { motion, AnimatePresence } from 'motion/react';
import { db, auth } from './firebase';
import { collection, onSnapshot, query, where, doc, updateDoc } from 'firebase/firestore';
import { consumeBackHandler } from './lib/backHandler';
import ErrorBoundary from './components/ErrorBoundary';
import ScrollToTop from './components/ScrollToTop';
import Layout from './components/Layout';
import PageLoader from './components/PageLoader';
import UserAppUpdates from './components/UserAppUpdates';
import { OfflineIndicator } from './components/OfflineIndicator';
import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { SplashScreen as CapacitorSplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { App as CapApp } from '@capacitor/app';
import {
  APP_MODE,
  isAdminPanelAllowed,
  isDeliveryPortalAllowed,
  isShopPortalAllowed,
  isUserStorefrontAllowed,
} from './config';

import Home from './pages/Home';
import Search from './pages/Search';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import OrderTracking from './pages/OrderTracking';
import Login from './pages/Login';
import Profile from './pages/Profile';
import Orders from './pages/Orders';

// Lazy-loaded pages
const Admin = lazy(() => import('./pages/Admin'));
const DeliveryPartner = lazy(() => import('./pages/DeliveryPartner'));
const Favorites = lazy(() => import('./pages/Favorites'));
const Reviews = lazy(() => import('./pages/Reviews'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Settings = lazy(() => import('./pages/Settings'));
const About = lazy(() => import('./pages/About'));
const Contact = lazy(() => import('./pages/Contact'));
const DeliveryPolicy = lazy(() => import('./pages/DeliveryPolicy'));
const DeliveryLogin = lazy(() => import('./pages/DeliveryLogin'));
const ShopDashboard = lazy(() => import('./pages/ShopDashboard'));
const Support = lazy(() => import('./pages/Support'));
const Developer = lazy(() => import('./pages/Developer'));
const DownloadAPK = lazy(() => import('./pages/DownloadAPK'));
const InvoicePage = lazy(() => import('./pages/InvoicePage'));
const Terms = lazy(() => import('./pages/Terms'));
const Maintenance = lazy(() => import('./pages/Maintenance'));

const ProtectedRoute = ({ children, role }: { children: React.ReactNode; role?: string }) => {
  const { user, profile, loading, isAdmin } = useAppContext();

  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace />;

  if (role === 'admin') {
    if (!isAdminPanelAllowed() || !isAdmin) return <Navigate to="/" replace />;
  }
  if (role && role !== 'admin' && profile?.role !== role && !isAdmin) {
    return <Navigate to={APP_MODE === 'shop' ? '/login' : '/'} replace />;
  }

  return <>{children}</>;
};

const NativeBackButtonHandler: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { language } = useAppContext();
  const lastBackPressRef = React.useRef<number>(0);

  const locationRef = React.useRef(location.pathname);
  locationRef.current = location.pathname;
  const languageRef = React.useRef(language);
  languageRef.current = language;

  React.useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const rootRoute =
      APP_MODE === 'delivery'
        ? '/delivery-dashboard'
        : APP_MODE === 'shop'
          ? '/shop-dashboard'
          : '/';

    const altRootRoutes = new Set<string>([
      rootRoute,
      ...(APP_MODE === 'delivery' ? ['/delivery-login'] : []),
      ...(APP_MODE === 'shop' ? ['/login'] : []),
    ]);

    const listenerPromise = CapApp.addListener('backButton', () => {
      // 1. Always close open modals, lightboxes, drawers, or category views first
      if (consumeBackHandler()) {
        return;
      }

      const currentPath = locationRef.current;

      // 2. If not on the home/root route, navigate back inside the app (never close app!)
      if (!altRootRoutes.has(currentPath)) {
        const historyIdx = window.history.state?.idx;
        if (typeof historyIdx === 'number' && historyIdx > 0) {
          navigate(-1);
        } else {
          navigate(rootRoute, { replace: true });
        }
        return;
      }

      // 3. On root screen: require a second back tap within 2.2s before exiting
      const now = Date.now();
      if (now - lastBackPressRef.current < 2200) {
        CapApp.exitApp();
      } else {
        lastBackPressRef.current = now;
        toast.info(
          languageRef.current === 'hindi'
            ? 'ऐप बंद करने के लिए फिर से बैक दबाएं'
            : 'Press back again to exit Zypto',
          { duration: 2000 }
        );
      }
    });

    return () => {
      listenerPromise.then((handle) => handle.remove()).catch(() => {});
    };
  }, [navigate]);

  return null;
};

const AppContent = () => {
  const { loading, shopSettings, profile } = useAppContext();
  const adminAllowed = isAdminPanelAllowed();
  const deliveryAllowed = isDeliveryPortalAllowed();
  const shopAllowed = isShopPortalAllowed();
  const userAllowed = isUserStorefrontAllowed();
  const isDeliveryOnly = APP_MODE === 'delivery';
  const isShopOnly = APP_MODE === 'shop';

  React.useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      try {
        StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
        StatusBar.setStyle({ style: Style.Light }).catch(() => {});
        StatusBar.setBackgroundColor({ color: '#FFCE00' }).catch(() => {});
      } catch {
        // Ignore on unsupported platforms
      }

      PushNotifications.requestPermissions()
        .then((result) => {
          if (result.receive === 'granted') {
            PushNotifications.register();
          }
        })
        .catch(() => {});

      PushNotifications.addListener('registration', async (token) => {
        if (auth.currentUser) {
          try {
            await updateDoc(doc(db, 'users', auth.currentUser.uid), {
              fcmToken: token.value,
            });
          } catch (e) {
            console.error('Error saving FCM token', e);
          }
        }
      });

      PushNotifications.addListener('pushNotificationReceived', () => {
        playSound('notification');
      });

      return;
    }

    // Web notification listener (gracefully skipped on iOS Safari where unsupported)
    if (typeof window === 'undefined' || !('Notification' in window)) return;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const q = query(
      collection(db, 'push_notifications'),
      where('createdAt', '>=', today.toISOString())
    );

    let isFirstLoad = true;
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        if (isFirstLoad) {
          isFirstLoad = false;
          return;
        }
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const data = change.doc.data();
            playSound('notification');
            if ('Notification' in window && Notification.permission === 'granted') {
              try {
                new Notification(data.title || 'Zypto Update', {
                  body: data.message || '',
                  icon: '/pwa-192x192.png',
                });
              } catch {
                // Ignore Notification errors on iOS Safari
              }
            }
          }
        });
      },
      () => {
        // Ignore permission/offline errors in background listener
      }
    );
    return () => unsub();
  }, []);

  React.useEffect(() => {
    if (!loading && Capacitor.isNativePlatform()) {
      CapacitorSplashScreen.hide().catch(() => {});
    }
  }, [loading]);

  if (loading) return <PageLoader />;

  // Maintenance mode check (web admins can still enter)
  if (shopSettings?.maintenanceMode && !(adminAllowed && profile?.role === 'admin')) {
    return (
      <Suspense fallback={<PageLoader />}>
        <Maintenance />
      </Suspense>
    );
  }

  return (
    <Router>
      <div>
        <NativeBackButtonHandler />
        <ScrollToTop />
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* Dedicated Delivery Partner App Mode */}
            {isDeliveryOnly ? (
              <>
                <Route path="/delivery-login" element={<DeliveryLogin />} />
                <Route path="/delivery-dashboard" element={<DeliveryPartner />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="*" element={<Navigate to="/delivery-dashboard" replace />} />
              </>
            ) : isShopOnly ? (
              <>
                <Route path="/login" element={<Login />} />
                <Route
                  path="/shop-dashboard"
                  element={
                    <ProtectedRoute role="shop">
                      <ShopDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route path="/invoice/:orderId" element={<InvoicePage />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="*" element={<Navigate to="/shop-dashboard" replace />} />
              </>
            ) : (
              <>
                <Route path="/login" element={<Login />} />
                {deliveryAllowed && (
                  <>
                    <Route path="/delivery-login" element={<DeliveryLogin />} />
                    <Route path="/delivery-dashboard" element={<DeliveryPartner />} />
                  </>
                )}
                <Route path="/invoice/:orderId" element={<InvoicePage />} />

                {userAllowed && (
                  <>
                    <Route element={<Layout />}>
                      <Route path="/" element={<Home />} />
                      <Route path="/search" element={<Search />} />
                      <Route path="/cart" element={<Cart />} />
                      <Route
                        path="/orders"
                        element={
                          <ProtectedRoute>
                            <Orders />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="/profile"
                        element={
                          <ProtectedRoute>
                            <Profile />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="/favorites"
                        element={
                          <ProtectedRoute>
                            <Favorites />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="/reviews"
                        element={
                          <ProtectedRoute>
                            <Reviews />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="/notifications"
                        element={
                          <ProtectedRoute>
                            <Notifications />
                          </ProtectedRoute>
                        }
                      />
                      <Route
                        path="/settings"
                        element={
                          <ProtectedRoute>
                            <Settings />
                          </ProtectedRoute>
                        }
                      />
                      <Route path="/about" element={<About />} />
                      <Route path="/support" element={<Support />} />
                      <Route path="/contact" element={<Contact />} />
                      <Route path="/delivery-policy" element={<DeliveryPolicy />} />
                      <Route path="/developer" element={<Developer />} />
                      <Route path="/download-app" element={<DownloadAPK />} />
                      <Route path="/terms" element={<Terms />} />
                      <Route
                        path="/orders/:orderId"
                        element={
                          <ProtectedRoute>
                            <OrderTracking />
                          </ProtectedRoute>
                        }
                      />
                    </Route>

                    <Route
                      path="/checkout"
                      element={
                        <ProtectedRoute>
                          <Checkout />
                        </ProtectedRoute>
                      }
                    />
                  </>
                )}

                {/* Shop partner dashboard (only in Shop app or Web mode) */}
                {shopAllowed && (
                  <Route
                    path="/shop-dashboard"
                    element={
                      <ProtectedRoute role="shop">
                        <ShopDashboard />
                      </ProtectedRoute>
                    }
                  />
                )}

                {/* Admin panel is strictly WEB-ONLY — blocked inside APKs and user/delivery builds */}
                {adminAllowed ? (
                  <Route
                    path="/admin/*"
                    element={
                      <ProtectedRoute role="admin">
                        <Admin />
                      </ProtectedRoute>
                    }
                  />
                ) : (
                  <Route path="/admin/*" element={<Navigate to="/" replace />} />
                )}

                <Route path="*" element={<Navigate to="/" replace />} />
              </>
            )}
          </Routes>
        </Suspense>
        <OfflineIndicator />
        <Toaster
          position="bottom-center"
          visibleToasts={1}
          duration={1600}
          expand={false}
          richColors
          theme="light"
          offset={88}
          toastOptions={{
            className: '!rounded-2xl !shadow-lg !text-xs !font-bold !py-2.5 !px-4',
          }}
        />
      </div>
    </Router>
  );
};

export default function App() {
  const { loading } = useAppContext();

  return (
    <div className="relative min-h-screen bg-bg-main transition-colors duration-300 overflow-x-clip">
      <UserAppUpdates />
      {!loading ? (
        <motion.div
          key="app-content"
          initial={{ opacity: 0.94 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.16 }}
          className="w-full min-h-[100dvh]"
        >
          <ErrorBoundary>
            <AppContent />
          </ErrorBoundary>
        </motion.div>
      ) : (
        <PageLoader key="loader" />
      )}
    </div>
  );
}
