import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, ArrowLeft, Truck, User, Eye, EyeOff, Smartphone, Store, Zap, ShieldCheck, ShoppingBag, MapPin, Loader2 } from 'lucide-react';
import { auth, db } from '../firebase';
import { signInAnonymously } from 'firebase/auth';
import { doc, setDoc, getDoc, updateDoc, query, collection, where, getDocs } from 'firebase/firestore';
import { Shop } from '../types';
import { toast } from 'sonner';
import { APP_MODE, getCloudFunctionsUrl } from '../config';
import { motion, AnimatePresence } from 'motion/react';
import axios from 'axios';
import { useAppContext } from '../context/AppContext';
import { useProduct } from '../context/ProductContext';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { performGoogleSignIn } from '../lib/googleAuth';
import { GoogleLogo } from '../components/GoogleLogo';

const Login = () => {
  const { shopSettings } = useProduct();
  const { updateProfile } = useAppContext();
  const authContext = useAppContext();
  const [email] = useState('');

  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mode, setMode] = useState<'login' | 'name' | 'shop' | 'delivery' | 'phone' | 'otp-verify'>(
    APP_MODE === 'delivery' ? 'delivery' : APP_MODE === 'shop' ? 'shop' : 'login'
  );
  const [shopUsername, setShopUsername] = useState('');
  const [shopPassword, setShopPassword] = useState('');
  const [deliveryPhone, setDeliveryPhone] = useState('');
  const [deliveryPassword, setDeliveryPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (authContext?.user && authContext?.profile) {
      if (APP_MODE === 'shop') {
        if (authContext.profile.role === 'shop' || authContext.isAdmin) {
          navigate('/shop-dashboard', { replace: true });
        }
        return;
      }
      if (authContext.profile.role === 'shop') {
        navigate('/shop-dashboard', { replace: true });
        return;
      }
      // Check if profile is complete
      if (authContext.profile.name && authContext.profile.phone) {
        if (mode === 'name') return; // Don't interrupt if they just saved
        navigate('/');
      } else {
        // Profile is incomplete but user is logged in
        if (mode !== 'name') {
          setMode('name');
        }
      }
    }
  }, [authContext, navigate, mode]);

  const [verificationId, setVerificationId] = useState('');

  // Setup listeners for Capacitor
  useEffect(() => {
    let codeSentListener: any;
    let completedListener: any;
    if (Capacitor.isNativePlatform()) {
      codeSentListener = FirebaseAuthentication.addListener('phoneCodeSent', (event: any) => {
        if (event.verificationId) {
          setVerificationId(event.verificationId);
          setMode('otp-verify');
          toast.success('OTP sent successfully via Firebase');
        }
      });
      completedListener = FirebaseAuthentication.addListener('phoneVerificationCompleted', async (event: any) => {
         // Auto-verification check logic goes here if needed.
         // You can optionally perform confirmVerificationCode or reload auth state.
      });
    }
    return () => {
      if (codeSentListener) codeSentListener.remove();
      if (completedListener) completedListener.remove();
    };
  }, []);

  const handleSendOTP = async () => {
    if (!phone || phone.length < 10) {
      toast.error('Please enter a valid 10-digit phone number');
      return;
    }
    setLoading(true);
    try {
      if (Capacitor.isNativePlatform()) {
        await FirebaseAuthentication.signInWithPhoneNumber({
          phoneNumber: `+91${phone.trim().replace(/\D/g, '')}`
        });
        toast.info('Sending OTP...');
      } else {
        const newOtp = Math.floor(1000 + Math.random() * 9000).toString();
        setGeneratedOtp(newOtp);
        
        const response = await axios.post(`${getCloudFunctionsUrl()}/sendSms`, {
          phone: phone.trim(),
          otp: newOtp
        });

        if (response.data.success) {
          toast.success('OTP sent successfully!');
          setMode('otp-verify');
        } else {
          toast.error(response.data.message || 'Failed to send OTP');
        }
      }
    } catch (error: any) {
      console.error('OTP Send Error:', error);
      toast.error('Failed to send OTP. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    setLoading(true);
    try {
      if (Capacitor.isNativePlatform()) {
        if (!verificationId) throw new Error('Missing verification ID');
        const authResult = await FirebaseAuthentication.confirmVerificationCode({
          verificationId,
          verificationCode: otp
        });
        if (!authResult.user) throw new Error('Firebase verify failed');
        // We do not have the direct smsCode credential here, rely on automatic sync
        // Or if ID token is returned, sign in via Custom Token
        if (authResult.credential?.idToken && !auth.currentUser) {
            // Cannot build phone credential here easily without smsCode actually
            // If Capacitor synced it natively, we just take auth.currentUser
        }
      } else {
        if (otp !== generatedOtp) {
          toast.error('Invalid OTP. Please check and try again.');
          setLoading(false);
          return;
        }
        // Sign in anonymously first to get a UID if not logged in
        if (!auth.currentUser) {
          await signInAnonymously(auth);
        }
      }

      // Check current user again
      const currentUser = auth.currentUser;
      if (!currentUser) throw new Error('Auth failed, no current user');

      const normalizedPhone = phone.trim();

      // Check if user already exists by phone number across ALL users
      // This helps recover accounts when using anonymous auth across devices
      const phoneQuery = query(collection(db, 'users'), where('phone', '==', `+91${normalizedPhone.replace(/\D/g, '')}`));
      const phoneSnap = await getDocs(phoneQuery);
      
      let existingProfile = null;
      if (!phoneSnap.empty) {
         // Sort to get the most recent or correctly formed profile
         const profiles = phoneSnap.docs.map(d => d.data());
         existingProfile = profiles.find(p => p.name) || profiles[0];
      }

      // Wait for current user doc
      const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
      const currentHasName = userDoc.exists() && userDoc.data()?.name;

      if (existingProfile && existingProfile.name && !currentHasName) {
         // Recover existing user data for this new UID
         await setDoc(doc(db, 'users', currentUser.uid), {
           ...existingProfile,
           uid: currentUser.uid, // update to new UID
           lastLogin: new Date().toISOString()
         }, { merge: true });
         
         toast.success(`Welcome back, ${existingProfile.name}!`);
         navigate('/');
         return;
      }

      const realPhone = `+91${normalizedPhone.replace(/\D/g, '')}`;
      // We consider it a new user if the doc doesn't exist OR if it exists but has no name
      // AuthContext might have prematurely created the document with an empty name
      if (!userDoc.exists() || !userDoc.data()?.name || !userDoc.data()?.phone) {
        // New user - need to get name
        // We ensure we at least store the phone in case they refresh
        await setDoc(doc(db, 'users', currentUser.uid), {
          uid: currentUser.uid,
          phone: realPhone,
          role: 'user',
          createdAt: new Date().toISOString(),
          lastLogin: new Date().toISOString()
        }, { merge: true });
        
        setMode('name');
      } else {
        // Existing user - update phone if needed and redirect
        await updateDoc(doc(db, 'users', currentUser.uid), {
          phone: realPhone,
          lastLogin: new Date().toISOString()
        });
        toast.success('Login successful!');
        navigate('/');
      }
    } catch (error: any) {
      toast.error('Verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDeliveryLogin = async () => {
    if (!deliveryPhone || !deliveryPassword) {
      toast.error('Please enter credentials');
      return;
    }
    setLoading(true);
    try {
      if (!auth.currentUser) await signInAnonymously(auth);
      
      const normalizedPhone = deliveryPhone.trim().replace(/\D/g, '');
      const q = query(collection(db, 'deliveryPartners'), where('phone', '==', normalizedPhone));
      const snapshot = await getDocs(q);
      
      if (!snapshot.empty) {
        const partnerDoc = snapshot.docs[0];
        const partnerData = partnerDoc.data();
        
        if (partnerData.password === deliveryPassword.trim()) {
          if (partnerData.disabled === true || partnerData.isBanned === true) {
            toast.error('Your account is deactivated. Contact admin.');
            return;
          }
          const sessionId = Math.random().toString(36).substring(2) + Date.now().toString(36);
          const uid = auth.currentUser?.uid || '';

          await updateProfile({
            role: 'delivery',
            name: partnerData.name,
            phone: partnerData.phone,
            updatedAt: new Date().toISOString()
          });

          await updateDoc(doc(db, 'deliveryPartners', partnerDoc.id), {
            authUid: uid,
            lastLogin: new Date().toISOString(),
            sessionId,
          }).catch(() => {});

          localStorage.setItem('delivery_partner', JSON.stringify({
            id: partnerDoc.id,
            ...partnerData,
            authUid: uid,
            sessionId,
          }));

          toast.success(`Welcome ${partnerData.name}!`);
          navigate('/delivery-dashboard', { replace: true });
        } else {
          toast.error('Invalid password');
        }
      } else {
        toast.error('Delivery partner not found');
      }
    } catch (error: any) {
      toast.error(error.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const completeShopSession = async (shopId: string, shopData: Shop, emailFallback?: string) => {
    const newSessionId = Math.random().toString(36).substring(2) + Date.now().toString(36);
    localStorage.setItem('shop_session_id', newSessionId);

    // CRITICAL: Write users/{uid} with role:'shop' & shopId FIRST
    // so firestore.rules allows the subsequent update to shops/{shopId}.
    await updateProfile({
      role: 'shop',
      shopId,
      name: shopData.name,
      email: shopData.email || emailFallback || '',
      updatedAt: new Date().toISOString(),
      sessionId: newSessionId,
    });

    try {
      await updateDoc(doc(db, 'shops', shopId), {
        activeSessionId: newSessionId,
        lastLoginAt: new Date().toISOString(),
      });
    } catch (syncErr) {
      console.warn('Shop session timestamp sync warning:', syncErr);
    }

    toast.success(`Welcome ${shopData.name}!`);
    navigate('/shop-dashboard', { replace: true });
  };

  const handleShopLogin = async () => {
    if (!shopUsername || !shopPassword) {
      toast.error('Please enter credentials');
      return;
    }
    setLoading(true);
    
    try {
      if (!auth.currentUser) {
        await signInAnonymously(auth);
      }

      const trimmedUser = shopUsername.trim();
      const trimmedPass = shopPassword.trim();
      const q = query(collection(db, 'shops'), where('username', '==', trimmedUser));
      const snapshot = await getDocs(q);

      let matchedDoc = !snapshot.empty ? snapshot.docs[0] : null;
      if (!matchedDoc) {
        const allShopsSnap = await getDocs(collection(db, 'shops'));
        matchedDoc =
          allShopsSnap.docs.find(
            (d) => String(d.data().username || '').toLowerCase() === trimmedUser.toLowerCase()
          ) || null;
      }

      if (!matchedDoc) {
        toast.error('Shop account not found. Please contact admin.');
        return;
      }

      const shopData = matchedDoc.data() as Shop;
      if (shopData.password !== trimmedPass) {
        toast.error('Invalid password');
        return;
      }

      await completeShopSession(matchedDoc.id, shopData);
    } catch (error: any) {
      console.error('Shop login error:', error);
      toast.error(error?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleShopGoogleLogin = async () => {
    setLoading(true);
    try {
      const authRes = await performGoogleSignIn();
      if (authRes.cancelled || !authRes.user) return;
      const gUser = authRes.user;
      const gEmail = String(gUser.email || '').trim().toLowerCase();

      if (!gEmail) {
        await auth.signOut().catch(() => {});
        toast.error('Could not read your Google email address.');
        return;
      }

      const allShopsSnap = await getDocs(collection(db, 'shops'));
      const matchedDoc = allShopsSnap.docs.find(
        (d) => String(d.data().email || '').trim().toLowerCase() === gEmail
      );

      if (!matchedDoc) {
        await auth.signOut().catch(() => {});
        toast.error('No shop is linked to this Google email. Ask Admin to add your email to your shop.');
        return;
      }

      await completeShopSession(matchedDoc.id, matchedDoc.data() as Shop, gEmail);
    } catch (error: any) {
      toast.error(error?.message || 'Google login failed for shop');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
      const authRes = await performGoogleSignIn();
      if (authRes.cancelled || !authRes.user) return;
      const user = authRes.user;

      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (userDoc.exists() && userDoc.data()?.role === 'shop') {
        toast.success('Welcome back!');
        navigate('/shop-dashboard', { replace: true });
        return;
      }
      if (!userDoc.exists() || !userDoc.data()?.name || !userDoc.data()?.phone) {
        setMode('name');
        if (user.displayName) setName(user.displayName);
      } else {
        toast.success('Login successful');
        navigate('/', { replace: true });
      }
    } catch (error: any) {
      toast.error(error?.message || 'Failed to login with Google');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveName = async () => {
    if (!name.trim()) {
      toast.error('Please enter your name');
      return;
    }

    setLoading(true);
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) throw new Error('No user found');
      
      const normalizedPhone = phone.trim();

      await setDoc(doc(db, 'users', currentUser.uid), {
        uid: currentUser.uid,
        name: name.trim(),
        phone: normalizedPhone,
        email: currentUser.email || email || '',
        role: 'user',
        createdAt: new Date().toISOString(),
      }, { merge: true });

      toast.success('Ready to Zypto!');
      navigate('/');
    } catch (error: any) {
      toast.error('Failed to save profile');
    } finally {
      setLoading(false);
    }
  };

  const heroTitle =
    APP_MODE === 'shop'
      ? 'Zypto Shop'
      : APP_MODE === 'delivery'
      ? 'Zypto Rider'
      : shopSettings?.shopName || 'Zypto';

  const heroSubtitle =
    APP_MODE === 'shop'
      ? 'SHOP PARTNER APP'
      : APP_MODE === 'delivery'
      ? 'DELIVERY PARTNER APP'
      : `${(shopSettings?.preparationTime || '10 MIN').toUpperCase()} DELIVERY`;

  return (
    <div className="min-h-[100dvh] bg-[#131313] flex flex-col max-w-md mx-auto relative overflow-x-clip font-sans">
      {/* Clean Dark Brand Hero */}
      <div
        className="shrink-0 relative flex flex-col items-center justify-center px-6 pb-8 text-center"
        style={{ paddingTop: 'max(2.75rem, calc(env(safe-area-inset-top, 0px) + 1.5rem))' }}
      >
        <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-56 rounded-full bg-[#FDD017]/15 blur-3xl" />

        <motion.div
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-3xl shadow-[0_14px_40px_rgba(255,206,0,0.3)] ring-2 ring-[#FFCE00]/40 overflow-hidden bg-[#FFCE00] mb-4"
        >
          <img
            src="/zypto-logo.png"
            className="w-full h-full object-cover"
            alt="Zypto Logo"
            draggable={false}
          />
        </motion.div>

        <h1 className="relative text-3xl font-black tracking-tight text-white">
          {heroTitle}
        </h1>
        <p className="relative text-[11px] font-extrabold tracking-[0.28em] text-[#FDD017] uppercase mt-1">
          {heroSubtitle}
        </p>
      </div>

      {/* Bottom Sheet */}
      <motion.div
        initial={{ y: 28, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="flex-1 bg-white rounded-t-[2rem] shadow-[0_-12px_40px_rgba(0,0,0,0.25)] px-5 sm:px-7 pt-7 relative z-20 flex flex-col"
        style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
      >
        <AnimatePresence mode="wait">
          {mode === 'login' ? (
            <motion.div
              key="main"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="flex-1 flex flex-col"
            >
              <div className="text-center mb-7">
                <h2 className="text-2xl font-black text-[#131313] tracking-tight">
                  Groceries in minutes
                </h2>
                <p className="text-sm font-medium text-neutral-500 mt-1">
                  Sign in to continue
                </p>
              </div>

              <div className="space-y-3">
                <button
                  onClick={handleGoogleLogin}
                  disabled={loading}
                  className="w-full bg-white hover:bg-neutral-50 border-2 border-neutral-200 text-[#131313] py-4 px-5 rounded-2xl font-bold text-base transition-all active:scale-[0.98] shadow-sm flex items-center justify-center gap-3 cursor-pointer disabled:opacity-70"
                >
                  {loading ? (
                    <Loader2 className="w-5 h-5 animate-spin text-[#0C831F]" />
                  ) : (
                    <GoogleLogo className="w-5 h-5" />
                  )}
                  <span>{loading ? 'Signing in...' : 'Continue with Google'}</span>
                </button>

                {(APP_MODE === 'user' || APP_MODE === 'web') && (
                  <button
                    type="button"
                    onClick={() => navigate('/')}
                    disabled={loading}
                    className="w-full py-3 rounded-xl text-sm font-bold text-neutral-500 hover:text-[#131313] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Continue as Guest
                  </button>
                )}

                {APP_MODE === 'web' && (
                  <>
                    <div className="flex items-center gap-3 py-2">
                      <div className="h-[1px] bg-neutral-200 flex-1" />
                      <span className="text-[10px] font-extrabold text-neutral-400 uppercase tracking-widest">
                        Partner Logins
                      </span>
                      <div className="h-[1px] bg-neutral-200 flex-1" />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => setMode('shop')}
                        className="bg-neutral-50 border border-neutral-200 flex flex-col items-center justify-center p-3.5 rounded-2xl hover:bg-neutral-100 transition-colors gap-1.5 cursor-pointer"
                      >
                        <Store size={20} className="text-[#131313]" />
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-700">
                          Shop
                        </span>
                      </button>
                      <button
                        onClick={() => setMode('delivery')}
                        className="bg-neutral-50 border border-neutral-200 flex flex-col items-center justify-center p-3.5 rounded-2xl hover:bg-neutral-100 transition-colors gap-1.5 cursor-pointer"
                      >
                        <Truck size={20} className="text-[#131313]" />
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-700">
                          Rider
                        </span>
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* How Zypto Works */}
              <div className="mt-7 bg-neutral-50 p-4 rounded-2xl border border-neutral-200">
                <div className="flex items-center justify-between mb-3.5">
                  <h3 className="text-[11px] font-extrabold uppercase tracking-widest text-neutral-600">
                    How Zypto Works
                  </h3>
                  {shopSettings?.howToLink && (
                    <a
                      href={shopSettings.howToLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] font-extrabold text-[#0C831F] uppercase tracking-wider bg-green-100 px-2.5 py-1 rounded-full flex items-center gap-0.5 whitespace-nowrap"
                    >
                      <span>Watch Video</span>
                      <ChevronRight size={12} />
                    </a>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2 items-stretch">
                  <div className="bg-white rounded-xl p-2.5 border border-neutral-200 text-center flex flex-col items-center justify-start h-full">
                    <div className="w-8 h-8 bg-green-50 text-[#0C831F] rounded-lg flex items-center justify-center mb-2 shrink-0">
                      <ShoppingBag size={16} />
                    </div>
                    <p className="text-[11px] font-black text-[#131313] whitespace-nowrap">1. Order</p>
                    <p className="text-[10px] text-neutral-500 mt-0.5 leading-tight">Pick nearby items</p>
                  </div>
                  <div className="bg-white rounded-xl p-2.5 border border-neutral-200 text-center flex flex-col items-center justify-start h-full">
                    <div className="w-8 h-8 bg-yellow-50 text-amber-600 rounded-lg flex items-center justify-center mb-2 shrink-0">
                      <MapPin size={16} />
                    </div>
                    <p className="text-[11px] font-black text-[#131313] whitespace-nowrap">2. Track</p>
                    <p className="text-[10px] text-neutral-500 mt-0.5 leading-tight">Live updates</p>
                  </div>
                  <div className="bg-white rounded-xl p-2.5 border border-neutral-200 text-center flex flex-col items-center justify-start h-full">
                    <div className="w-8 h-8 bg-neutral-100 text-[#131313] rounded-lg flex items-center justify-center mb-2 shrink-0">
                      <Truck size={16} />
                    </div>
                    <p className="text-[11px] font-black text-[#131313] whitespace-nowrap">3. Pay Cash</p>
                    <p className="text-[10px] text-neutral-500 mt-0.5 leading-tight">At your door</p>
                  </div>
                </div>
              </div>
            </motion.div>
          ) : mode === 'phone' ? (
            <motion.div 
              key="phone"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex-1 space-y-6"
            >
              <button 
                onClick={() => setMode('login')}
                className="flex items-center gap-2 text-gray-500 font-bold text-sm mb-4"
              >
                <ArrowLeft size={18} /> Back
              </button>
              
              <div className="mb-2">
                <div className="flex items-center gap-2 text-[#0C831F] mb-2">
                   <Smartphone size={20} />
                   <span className="text-[10px] font-black uppercase tracking-widest">Phone Login</span>
                </div>
                <h2 className="text-2xl font-black text-[#131313] tracking-tight">Enter Number</h2>
                <p className="text-sm font-medium text-neutral-500">We'll send a 4-digit code to verify</p>
              </div>
              
              <div className="space-y-4">
                <div className="relative">
                  <div className="absolute left-5 top-1/2 -translate-y-1/2 flex items-center gap-2 pr-4 border-r border-neutral-200">
                    <span className="text-sm font-black text-neutral-500">+91</span>
                  </div>
                  <input 
                    type="tel"
                    placeholder="Phone Number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl py-4 pl-20 pr-6 font-black text-lg text-[#131313] focus:bg-white focus:border-[#131313] transition-all outline-none"
                    autoFocus
                  />
                </div>
                
                <button 
                  onClick={handleSendOTP}
                  disabled={loading || phone.length < 10}
                  className="w-full bg-[#131313] text-[#FDD017] py-4 rounded-2xl font-black text-base transition-all active:scale-[0.98] shadow-md disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{loading ? 'Sending...' : 'Send OTP'}</span>
                </button>
              </div>
            </motion.div>
          ) : mode === 'otp-verify' ? (
            <motion.div 
              key="otp-verify"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex-1 space-y-6"
            >
              <button 
                onClick={() => setMode('phone')}
                className="flex items-center gap-2 text-gray-500 font-bold text-sm mb-4"
              >
                <ArrowLeft size={18} /> Back
              </button>
              
              <div className="mb-2">
                <div className="flex items-center gap-2 text-[#0C831F] mb-2">
                   <ShieldCheck size={20} />
                   <span className="text-[10px] font-black uppercase tracking-widest">Verification</span>
                </div>
                <h2 className="text-2xl font-black text-[#131313] tracking-tight">Enter OTP</h2>
                <p className="text-sm font-medium text-neutral-500">Sent to +91 {phone}</p>
              </div>
              
              <div className="space-y-4">
                <input 
                  type="tel"
                  placeholder="0000"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl py-4 px-6 font-black text-3xl text-center text-[#131313] tracking-[0.5em] focus:bg-white focus:border-[#0C831F] transition-all outline-none"
                  autoFocus
                />
                
                <button 
                  onClick={handleVerifyOTP}
                  disabled={loading || otp.length < 4}
                  className="w-full bg-[#131313] text-[#FDD017] py-4 rounded-2xl font-black text-base transition-all active:scale-[0.98] shadow-md disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{loading ? 'Verifying...' : 'Verify & Continue'}</span>
                </button>

                <p className="text-center text-[10px] font-black text-neutral-400 uppercase tracking-widest leading-relaxed">
                  Didn't receive it? <button onClick={handleSendOTP} className="text-[#0C831F] underline">Resend OTP</button>
                </p>
              </div>
            </motion.div>
          ) : mode === 'shop' ? (
            <motion.div 
              key="shop"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex-1 space-y-6"
            >
              {APP_MODE !== 'shop' && (
                <button
                  onClick={() => setMode('login')}
                  className="flex items-center gap-2 text-gray-500 font-bold text-sm mb-4"
                >
                  <ArrowLeft size={18} /> Back
                </button>
              )}

              
              <div className="mb-2">
                <div className="flex items-center gap-2 text-[#0C831F] mb-2">
                   <Store size={20} />
                   <span className="text-[10px] font-black uppercase tracking-widest">Partner Portal</span>
                </div>
                <h2 className="text-2xl font-black text-[#131313] tracking-tight">Shop Login</h2>
                <p className="text-sm font-medium text-neutral-500">Manage your store & orders</p>
              </div>

              <div className="space-y-3.5">
                <input 
                  type="text"
                  placeholder="Username"
                  autoCapitalize="none"
                  autoComplete="off"
                  value={shopUsername}
                  onChange={(e) => setShopUsername(e.target.value)}
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl p-4 font-bold text-sm text-[#131313] focus:bg-white focus:border-[#131313] transition-all outline-none"
                />
                <div className="relative">
                  <input 
                    type={showPassword ? "text" : "password"}
                    placeholder="Password"
                    value={shopPassword}
                    onChange={(e) => setShopPassword(e.target.value)}
                    className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl p-4 pr-12 font-bold text-sm text-[#131313] focus:bg-white focus:border-[#131313] transition-all outline-none"
                  />
                  <button 
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400 p-1"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                
                <button 
                  onClick={handleShopLogin}
                  disabled={loading}
                  className="w-full bg-[#131313] text-[#FDD017] py-4 rounded-2xl font-black text-base transition-all active:scale-[0.98] shadow-md disabled:opacity-70 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{loading ? 'Signing in...' : 'Enter Dashboard'}</span>
                </button>

                <div className="flex items-center gap-3 py-1">
                  <div className="h-[1px] bg-neutral-200 flex-1" />
                  <span className="text-[10px] font-extrabold text-neutral-400 uppercase tracking-widest">Or</span>
                  <div className="h-[1px] bg-neutral-200 flex-1" />
                </div>

                <button
                  onClick={handleShopGoogleLogin}
                  disabled={loading}
                  className="w-full bg-white hover:bg-neutral-50 border-2 border-neutral-200 text-[#131313] py-3.5 rounded-2xl font-bold text-sm transition-all active:scale-[0.98] shadow-sm flex items-center justify-center gap-2.5 disabled:opacity-70 cursor-pointer"
                >
                  {loading ? (
                    <Loader2 className="w-5 h-5 animate-spin text-[#0C831F]" />
                  ) : (
                    <GoogleLogo className="w-5 h-5" />
                  )}
                  <span>{loading ? 'Signing in...' : 'Continue with Google'}</span>
                </button>
              </div>
            </motion.div>
          ) : mode === 'delivery' ? (
            <motion.div 
              key="delivery"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex-1 space-y-5"
            >
              {APP_MODE !== 'delivery' && (
                <button
                  onClick={() => setMode('login')}
                  className="flex items-center gap-2 text-neutral-500 font-bold text-sm mb-2"
                >
                  <ArrowLeft size={18} /> Back
                </button>
              )}
              
              <div className="mb-2">
                <div className="flex items-center gap-2 text-[#0C831F] mb-2">
                   <Truck size={20} />
                   <span className="text-[10px] font-black uppercase tracking-widest">Delivery Fleet</span>
                </div>
                <h2 className="text-2xl font-black text-[#131313] tracking-tight">Rider Login</h2>
                <p className="text-sm font-medium text-neutral-500">Deliver orders, earn daily</p>
              </div>

              <div className="space-y-3.5">
                <input 
                  type="tel"
                  placeholder="Phone Number"
                  value={deliveryPhone}
                  onChange={(e) => setDeliveryPhone(e.target.value.replace(/\D/g, ''))}
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl p-4 font-bold text-sm text-[#131313] tracking-wide focus:bg-white focus:border-[#131313] transition-all outline-none"
                />
                <div className="relative">
                  <input 
                    type={showPassword ? "text" : "password"}
                    placeholder="Password"
                    value={deliveryPassword}
                    onChange={(e) => setDeliveryPassword(e.target.value)}
                    className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl p-4 pr-12 font-bold text-sm text-[#131313] focus:bg-white focus:border-[#131313] transition-all outline-none"
                  />
                  <button 
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400 p-1"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                
                <button 
                  onClick={handleDeliveryLogin}
                  disabled={loading}
                  className="w-full bg-[#131313] text-[#FDD017] py-4 rounded-2xl font-black text-base transition-all active:scale-[0.98] shadow-md disabled:opacity-70 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{loading ? 'Signing in...' : 'Start Shift'}</span>
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div 
              key="name"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex-1 space-y-6"
            >
              <div className="text-center">
                <div className="w-14 h-14 bg-[#FDD017]/20 rounded-full flex items-center justify-center mx-auto mb-3">
                  <User size={28} className="text-[#131313]" />
                </div>
                <h2 className="text-2xl font-black text-[#131313] tracking-tight">Final Step</h2>
                <p className="text-sm font-medium text-neutral-500 mt-1">Add your name & mobile number</p>
              </div>

              <div className="space-y-3.5">
                <input 
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl py-4 px-5 font-bold text-base text-center text-[#131313] focus:bg-white focus:border-[#131313] transition-all outline-none"
                  autoFocus
                />

                <input 
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="Phone Number (10 digits)"
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-2xl py-4 px-5 font-bold text-base text-center text-[#131313] focus:bg-white focus:border-[#131313] transition-all outline-none"
                />

                <button 
                  onClick={handleSaveName}
                  disabled={loading || !name.trim() || phone.length < 10}
                  className="w-full bg-[#131313] text-[#FDD017] py-4 rounded-2xl font-black text-base transition-all active:scale-[0.98] shadow-md disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{loading ? 'Saving...' : 'Start Shopping'}</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-auto pt-6 space-y-3">
          <p className="text-[11px] font-medium text-neutral-400 text-center leading-relaxed px-2">
            By continuing, you agree to our{' '}
            <Link to="/terms" className="font-bold text-neutral-600 underline">Terms of Service</Link>
            {' & '}
            <Link to="/delivery-policy" className="font-bold text-neutral-600 underline">Delivery Policy</Link>
          </p>

          <div className="flex justify-center gap-6 pt-1">
            <div className="flex items-center gap-1.5 opacity-50">
              <ShieldCheck size={13} className="text-[#131313]" />
              <span className="text-[9px] font-extrabold uppercase tracking-widest text-[#131313]">Secure</span>
            </div>
            <div className="flex items-center gap-1.5 opacity-50">
              <Zap size={13} className="text-[#131313]" />
              <span className="text-[9px] font-extrabold uppercase tracking-widest text-[#131313]">Instant</span>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default Login;
