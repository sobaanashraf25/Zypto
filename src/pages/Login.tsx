import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, ArrowLeft, Chrome, Truck, User, Eye, EyeOff, Smartphone, Store, Zap, ShieldCheck, ShoppingBag, MapPin } from 'lucide-react';
import { auth, db } from '../firebase';
import { GoogleAuthProvider, signInWithPopup, signInAnonymously, signInWithCredential } from 'firebase/auth';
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

const PRODUCT_IMAGES = [
  "https://images.unsplash.com/photo-1550989460-0adf9ea622e2?w=300&h=400&fit=crop", // Groceries
  "https://images.unsplash.com/photo-1542838132-92c53300491e?w=300&h=400&fit=crop", // Market
  "https://images.unsplash.com/photo-1588964895597-cfccd6e2dbf9?w=300&h=400&fit=crop", // Vegetables
  "https://images.unsplash.com/photo-1543362906-acfc16c67564?w=300&h=400&fit=crop", // Fruits
  "https://images.unsplash.com/photo-1563203362-26a2ff457582?w=300&h=400&fit=crop", // Soft drinks
  "https://images.unsplash.com/photo-1583258292688-d0213dc5a3a8?w=300&h=400&fit=crop", // Supermarket
];

const TILE_DURATIONS = [22, 26, 20, 28, 24, 21, 27, 23, 25, 29, 22, 26];
const TILE_DELAYS = [-2, -7, -12, -4, -15, -9, -1, -11, -6, -16, -3, -10];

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
    APP_MODE === 'delivery' ? 'delivery' : 'login'
  );
  const [shopUsername, setShopUsername] = useState('');
  const [shopPassword, setShopPassword] = useState('');
  const [deliveryPhone, setDeliveryPhone] = useState('');
  const [deliveryPassword, setDeliveryPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (authContext?.user && authContext?.profile) {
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
          localStorage.setItem('delivery_partner', JSON.stringify({
            id: partnerDoc.id,
            ...partnerData,
            authUid: auth.currentUser?.uid
          }));
          
          await updateProfile({
            role: 'delivery',
            name: partnerData.name,
            phone: partnerData.phone,
            updatedAt: new Date().toISOString()
          });

          toast.success(`Welcome ${partnerData.name}!`);
          navigate('/delivery-dashboard');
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

        const q = query(
          collection(db, 'shops'), 
          where('username', '==', shopUsername.trim())
        );
        
        const snapshot = await getDocs(q);
        
        if (!snapshot.empty) {
          const shopDoc = snapshot.docs[0];
          const shopData = shopDoc.data() as Shop;
          
          if (shopData.password === shopPassword.trim()) {
            const newSessionId = Math.random().toString(36).substring(7);
            localStorage.setItem('shop_session_id', newSessionId);
            
            await updateDoc(doc(db, 'shops', shopDoc.id), { 
              activeSessionId: newSessionId,
              lastLoginAt: new Date().toISOString()
            });

            await updateProfile({
              role: 'shop',
              shopId: shopDoc.id,
              name: shopData.name,
              email: shopData.email || '',
              updatedAt: new Date().toISOString(),
              sessionId: newSessionId
            });

            toast.success(`Welcome ${shopData.name}!`);
            navigate('/shop-dashboard');
          } else {
            toast.error('Invalid password');
          }
        } else {
          // Case insensitive fallback check (local)
          const allShopsSnap = await getDocs(collection(db, 'shops'));
          const found = allShopsSnap.docs.find(d => d.data().username?.toLowerCase() === shopUsername.trim().toLowerCase());
          
          if (found) {
            const shopData = found.data() as Shop;
            if (shopData.password === shopPassword.trim()) {
              const newSessionId = Math.random().toString(36).substring(7);
              localStorage.setItem('shop_session_id', newSessionId);
              
              await updateDoc(doc(db, 'shops', found.id), { 
                activeSessionId: newSessionId,
                lastLoginAt: new Date().toISOString()
              });

              await updateProfile({
                role: 'shop',
                shopId: found.id,
                name: shopData.name,
                email: shopData.email || '',
                updatedAt: new Date().toISOString(),
                sessionId: newSessionId
              });
              toast.success(`Welcome ${shopData.name}!`);
              navigate('/shop-dashboard');
            } else {
              toast.error('Invalid password');
            }
          } else {
            toast.error('Shop settings not found. Please contact admin.');
          }
        }
    } catch (error: any) {
      console.error('Shop login error:', error);
      toast.error(error.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
      let user;
      if (Capacitor.isNativePlatform()) {
        const result = await FirebaseAuthentication.signInWithGoogle();
        const idToken = result.credential?.idToken;

        if (idToken) {
          const cred = GoogleAuthProvider.credential(idToken);
          const webResult = await signInWithCredential(auth, cred);
          user = webResult.user;
        } else if (auth.currentUser) {
          user = auth.currentUser;
        } else {
          throw new Error(
            'Google Sign-In did not return a login token. Ensure google-services.json and release SHA-1 are added in Firebase.'
          );
        }
      } else {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        const result = await signInWithPopup(auth, provider);
        user = result.user;
      }

      if (!user) throw new Error('Authentication failed');

      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (!userDoc.exists() || !userDoc.data()?.name || !userDoc.data()?.phone) {
        setMode('name');
        if (user.displayName) setName(user.displayName);
      } else {
        toast.success('Login successful');
        navigate('/');
      }
    } catch (error: any) {
      const msg = String(error?.message || '');
      if (error?.code === 'auth/popup-closed-by-user' || msg.toLowerCase().includes('cancel')) {
        return;
      }
      if (msg.includes('10') || msg.toLowerCase().includes('developer error')) {
        toast.error('Google Sign-In setup incomplete: add this APK SHA-1 fingerprint to Firebase Console.');
      } else {
        toast.error(msg || 'Failed to login with Google');
      }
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

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col max-w-md mx-auto relative overflow-x-clip font-sans pb-10">
      {/* Top Banner Area - Blinkit Style Grid */}
      <div className="shrink-0 h-[35vh] relative overflow-hidden bg-white">
        <div className="absolute inset-0 grid grid-cols-3 gap-2 p-2 rotate-12 scale-125 opacity-40">
           {PRODUCT_IMAGES.concat(PRODUCT_IMAGES).map((img, i) => (
             <motion.div 
              key={i}
              initial={{ y: 0 }}
              animate={{ y: -500 }}
              transition={{
                duration: TILE_DURATIONS[i % TILE_DURATIONS.length],
                repeat: Infinity,
                ease: "linear",
                delay: TILE_DELAYS[i % TILE_DELAYS.length]
              }}
              className="aspect-[3/4] rounded-xl overflow-hidden"
             >
               <img src={img} className="w-full h-full object-cover grayscale-[0.2]" alt="" />
             </motion.div>
           ))}
        </div>
        
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-white" />
        
        <div className="absolute top-12 left-1/2 -translate-x-1/2 text-center pointer-events-none">
          <motion.div 
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-16 h-16 bg-accent rounded-2xl mx-auto flex items-center justify-center shadow-xl shadow-accent/20 mb-3 overflow-hidden"
          >
            {shopSettings?.logoImage ? (
              <img src={shopSettings.logoImage} className="w-full h-full object-cover" alt="Logo" />
            ) : (
              <ShoppingBag size={32} className="text-white" />
            )}
          </motion.div>
          <h1 className="text-3xl font-black italic uppercase tracking-tighter text-accent">{shopSettings?.shopName || 'Zypto'}</h1>
          <p className="text-[9px] font-black tracking-[0.4em] text-gray-500 uppercase mt-0.5">{shopSettings?.preparationTime || '15 Minute'} Delivery</p>
        </div>
      </div>

      {/* Bottom Sheet - The actual login card */}
      <motion.div 
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        transition={{ type: "spring", damping: 25, stiffness: 200 }}
        className="flex-1 bg-white rounded-t-[3rem] shadow-[0_-20px_50px_rgba(0,0,0,0.1)] px-8 pt-10 relative z-20 flex flex-col"
      >
        <AnimatePresence mode="wait">
          {mode === 'login' ? (
            <motion.div 
              key="main"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="flex-1 flex flex-col"
            >
              <div className="text-center mb-10">
                <h2 className="text-2xl font-black text-gray-900 tracking-tight">India's last minute app</h2>
                <p className="text-sm font-medium text-gray-500 mt-1">Log in or sign up</p>
              </div>

              <div className="space-y-4">
                <button 
                  onClick={handleGoogleLogin}
                  disabled={loading}
                  className="w-full bg-accent text-white py-5 rounded-2xl font-black text-lg transition-all active:scale-95 shadow-lg shadow-accent/20 flex items-center justify-center gap-3 cursor-pointer"
                >
                  <Chrome size={24} />
                  <span>{loading ? 'Connecting...' : 'Continue with Google'}</span>
                </button>

                {APP_MODE === 'web' && (
                  <>
                    <div className="flex items-center gap-4 py-4">
                      <div className="h-[1px] bg-gray-100 flex-1" />
                      <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Partner Logins</span>
                      <div className="h-[1px] bg-gray-100 flex-1" />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <button
                        onClick={() => setMode('shop')}
                        className="bg-white border border-gray-200 flex flex-col items-center justify-center p-4 rounded-2xl hover:bg-gray-50 transition-colors shadow-sm gap-2"
                      >
                        <Store size={20} className="text-accent" />
                        <span className="text-[10px] font-black uppercase tracking-widest text-gray-600">Shop</span>
                      </button>
                      <button
                        onClick={() => setMode('delivery')}
                        className="bg-white border border-gray-200 flex flex-col items-center justify-center p-4 rounded-2xl hover:bg-gray-50 transition-colors shadow-sm gap-2"
                      >
                        <Truck size={20} className="text-purple-600" />
                        <span className="text-[10px] font-black uppercase tracking-widest text-gray-600">Delivery</span>
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* How it works — clean icon cards (no broken GIF URLs) */}
              <div className="mt-10 bg-gray-50 p-5 rounded-3xl border border-gray-200 mb-8">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xs font-black uppercase tracking-widest text-gray-600">How Zypto Works</h3>
                  {shopSettings?.howToLink && (
                    <a
                      href={shopSettings.howToLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] font-black text-[#0C831F] uppercase tracking-wider bg-green-100 px-3 py-1 rounded-full flex items-center gap-1"
                    >
                      <span>Watch Video</span>
                      <ChevronRight size={12} />
                    </a>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="bg-white rounded-2xl p-3 border border-gray-200 text-center">
                    <div className="w-9 h-9 bg-green-50 text-[#0C831F] rounded-xl flex items-center justify-center mx-auto mb-2">
                      <ShoppingBag size={18} />
                    </div>
                    <p className="text-xs font-black text-gray-900">1. Order</p>
                    <p className="text-[10px] text-gray-500 mt-0.5 leading-snug">Pick from nearby shops</p>
                  </div>
                  <div className="bg-white rounded-2xl p-3 border border-gray-200 text-center">
                    <div className="w-9 h-9 bg-yellow-50 text-amber-600 rounded-xl flex items-center justify-center mx-auto mb-2">
                      <MapPin size={18} />
                    </div>
                    <p className="text-xs font-black text-gray-900">2. Track</p>
                    <p className="text-[10px] text-gray-500 mt-0.5 leading-snug">Shop packs your order</p>
                  </div>
                  <div className="bg-white rounded-2xl p-3 border border-gray-200 text-center">
                    <div className="w-9 h-9 bg-purple-50 text-purple-600 rounded-xl flex items-center justify-center mx-auto mb-2">
                      <Truck size={18} />
                    </div>
                    <p className="text-xs font-black text-gray-900">3. Pay Cash</p>
                    <p className="text-[10px] text-gray-500 mt-0.5 leading-snug">COD at your doorstep</p>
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
                <div className="flex items-center gap-2 text-accent mb-2">
                   <Smartphone size={20} />
                   <span className="text-[10px] font-black uppercase tracking-widest">Phone Login</span>
                </div>
                <h2 className="text-2xl font-black text-gray-900 tracking-tight">Enter Number</h2>
                <p className="text-sm font-medium text-gray-500">We'll send a 4-digit code to verify</p>
              </div>
              
              <div className="space-y-6">
                <div className="relative">
                  <div className="absolute left-5 top-1/2 -translate-y-1/2 flex items-center gap-2 pr-4 border-r border-gray-100">
                    <span className="text-sm font-black text-gray-400">+91</span>
                  </div>
                  <input 
                    type="tel"
                    placeholder="Phone Number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    className="w-full bg-gray-50 border border-gray-200 rounded-2xl py-5 pl-20 pr-6 font-black text-lg focus:bg-white focus:border-accent transition-all outline-none"
                    autoFocus
                  />
                </div>
                
                <button 
                  onClick={handleSendOTP}
                  disabled={loading || phone.length < 10}
                  className="w-full bg-accent text-white py-5 rounded-2xl font-black text-lg transition-all active:scale-95 shadow-lg shadow-accent/20"
                >
                  {loading ? 'Sending...' : 'Send OTP'}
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
                <div className="flex items-center gap-2 text-green-600 mb-2">
                   <ShieldCheck size={20} />
                   <span className="text-[10px] font-black uppercase tracking-widest">Verification</span>
                </div>
                <h2 className="text-2xl font-black text-gray-900 tracking-tight">Enter OTP</h2>
                <p className="text-sm font-medium text-gray-500">Sent to +91 {phone}</p>
              </div>
              
              <div className="space-y-6">
                <input 
                  type="tel"
                  placeholder="0000"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-2xl py-5 px-6 font-black text-3xl text-center tracking-[0.5em] focus:bg-white focus:border-green-600 transition-all outline-none"
                  autoFocus
                />
                
                <button 
                  onClick={handleVerifyOTP}
                  disabled={loading || otp.length < 4}
                  className="w-full bg-green-600 text-white py-5 rounded-2xl font-black text-lg transition-all active:scale-95 shadow-lg shadow-green-600/20"
                >
                  {loading ? 'Verifying...' : 'Verify & Continue'}
                </button>

                <p className="text-center text-[10px] font-black text-gray-400 uppercase tracking-widest leading-relaxed">
                  Didn't receive it? <button onClick={handleSendOTP} className="text-accent underline">Resend OTP</button>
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
              <button 
                onClick={() => setMode('login')}
                className="flex items-center gap-2 text-gray-500 font-bold text-sm mb-4"
              >
                <ArrowLeft size={18} /> Back
              </button>

              
              <div className="mb-2">
                <div className="flex items-center gap-2 text-accent mb-2">
                   <Store size={20} />
                   <span className="text-[10px] font-black uppercase tracking-widest">Partner Portal</span>
                </div>
                <h2 className="text-2xl font-black text-gray-900 tracking-tight">Shop Login</h2>
                <p className="text-sm font-medium text-gray-500">Manage your business orders</p>
              </div>

              <div className="space-y-4">
                <input 
                  type="text"
                  placeholder="Username"
                  autoCapitalize="none"
                  autoComplete="off"
                  value={shopUsername}
                  onChange={(e) => setShopUsername(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-100 rounded-2xl p-5 font-bold text-sm focus:bg-white focus:border-accent transition-all outline-none"
                />
                <div className="relative">
                  <input 
                    type={showPassword ? "text" : "password"}
                    placeholder="PASSWORD"
                    value={shopPassword}
                    onChange={(e) => setShopPassword(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-2xl p-5 font-black focus:bg-white focus:border-accent transition-all outline-none"
                  />
                  <button 
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-6 top-1/2 -translate-y-1/2 text-gray-400"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                
                <button 
                  onClick={handleShopLogin}
                  disabled={loading}
                  className="w-full bg-accent text-white py-5 rounded-2xl font-black text-lg transition-all active:scale-95 shadow-lg shadow-accent/20"
                >
                  {loading ? 'Authenticating...' : 'Enter Dashboard'}
                </button>
              </div>
            </motion.div>
          ) : mode === 'delivery' ? (
            <motion.div 
              key="delivery"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex-1 space-y-6"
            >
              {APP_MODE !== 'delivery' && (
                <button
                  onClick={() => setMode('login')}
                  className="flex items-center gap-2 text-gray-500 font-bold text-sm mb-4"
                >
                  <ArrowLeft size={18} /> Back
                </button>
              )}
              
              <div className="mb-2">
                <div className="flex items-center gap-2 text-purple-600 mb-2">
                   <Truck size={20} />
                   <span className="text-[10px] font-black uppercase tracking-widest">Delivery Fleet</span>
                </div>
                <h2 className="text-2xl font-black text-gray-900 tracking-tight">Partner Login</h2>
                <p className="text-sm font-medium text-gray-500">Deliver smiles, earn daily</p>
              </div>

              <div className="space-y-4">
                <input 
                  type="tel"
                  placeholder="PHONE"
                  value={deliveryPhone}
                  onChange={(e) => setDeliveryPhone(e.target.value.replace(/\D/g, ''))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-2xl p-5 font-black text-sm tracking-widest focus:bg-white focus:border-purple-600 transition-all outline-none"
                />
                <div className="relative">
                  <input 
                    type={showPassword ? "text" : "password"}
                    placeholder="PASSWORD"
                    value={deliveryPassword}
                    onChange={(e) => setDeliveryPassword(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-2xl p-5 font-black focus:bg-white focus:border-purple-600 transition-all outline-none"
                  />
                  <button 
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-6 top-1/2 -translate-y-1/2 text-gray-400"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                
                <button 
                  onClick={handleDeliveryLogin}
                  disabled={loading}
                  className="w-full bg-purple-600 text-white py-5 rounded-2xl font-black text-lg transition-all active:scale-95 shadow-lg shadow-purple-600/20"
                >
                  {loading ? 'Authenticating...' : 'Start Shift'}
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div 
              key="name"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex-1 space-y-8"
            >
              <div className="text-center">
                <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <User size={32} className="text-primary" />
                </div>
                <h2 className="text-2xl font-black text-gray-900 tracking-tight">Final Step</h2>
                <p className="text-sm font-medium text-gray-500 mt-1">What should we call you?</p>
              </div>

              <div className="space-y-4">
                <input 
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full bg-gray-50 border border-gray-200 rounded-2xl py-5 px-6 font-black text-lg text-center focus:bg-white focus:border-primary transition-all outline-none"
                  autoFocus
                />

                <input 
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="Phone Number (10 digits)"
                  className="w-full bg-gray-50 border border-gray-200 rounded-2xl py-5 px-6 font-black text-lg text-center focus:bg-white focus:border-primary transition-all outline-none"
                />

                <button 
                  onClick={handleSaveName}
                  disabled={loading || !name.trim() || phone.length < 10}
                  className="w-full bg-primary text-white py-5 rounded-2xl font-black text-lg transition-all active:scale-95 shadow-lg shadow-primary/20"
                >
                  {loading ? 'Saving...' : 'Start Shopping'}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="pb-8 pt-6">
          <p className="text-[10px] font-medium text-gray-400 text-center leading-relaxed px-4">
            By continuing, you agree to our <br />
            <Link to="/terms" className="font-bold text-gray-600 underline">Terms of Service</Link> and <Link to="/delivery-policy" className="font-bold text-gray-600 underline">Delivery Policy</Link>
          </p>
        </div>
      </motion.div>

      {/* Trust Badges */}
      <div className="flex justify-center gap-6 py-4 bg-white z-10">
         <div className="flex items-center gap-1.5 opacity-40">
            <ShieldCheck size={14} className="text-gray-900" />
            <span className="text-[8px] font-black uppercase tracking-widest text-gray-900">Secure</span>
         </div>
         <div className="flex items-center gap-1.5 opacity-40">
            <Zap size={14} className="text-gray-900" />
            <span className="text-[8px] font-black uppercase tracking-widest text-gray-900">Instant</span>
         </div>
      </div>
    </div>
  );
};

export default Login;
