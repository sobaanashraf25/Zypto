import React, { useEffect, useState } from 'react';
import { MapPin, User, Search, ChevronDown, Store } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAppContext } from '../context/AppContext';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { LocationPickerModal } from './maps/LocationPickerModal';
import { PWAInstallButton } from './PWAInstallButton';
import { isAdminPanelAllowed } from '../config';

const SEARCH_HINTS_EN = ['"milk"', '"dudh"', '"chini"', '"bread"', '"aloo"', '"chips"'];
const SEARCH_HINTS_HI = ['"दूध"', '"चीनी"', '"आटा"', '"चावल"', '"आलू"', '"चाय"'];

const Header: React.FC = () => {
  const {
    profile,
    isAdmin,
    isShop,
    language,
    setLanguage,
    updateProfile,
    updateUserLocation,
    shopSettings,
  } = useAppContext();
  const navigate = useNavigate();
  const isHindi = language === 'hindi';
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [hintIndex, setHintIndex] = useState(0);

  const hints = isHindi ? SEARCH_HINTS_HI : SEARCH_HINTS_EN;

  useEffect(() => {
    const timer = setInterval(() => {
      setHintIndex((prev) => (prev + 1) % hints.length);
    }, 2400);
    return () => clearInterval(timer);
  }, [hints.length]);

  const toggleLanguage = () => {
    const next = isHindi ? 'english' : 'hindi';
    setLanguage(next);
    setHintIndex(0);
    toast.success(next === 'hindi' ? 'हिंदी चालू हो गई' : 'Switched to English');
  };

  return (
    <header
      className="w-full sticky top-0 z-[100] max-w-md mx-auto bg-bg-glass backdrop-blur-xl border-b border-border-subtle"
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
    >
      <div className="px-4 py-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setIsLocationModalOpen(true)}
            className="flex items-center gap-2 min-w-0 flex-1 text-left active:scale-[0.98] transition-transform"
          >
            <img
              src="/zypto-logo.png"
              alt="Zypto"
              className="w-9 h-9 rounded-xl object-cover shrink-0 shadow-sm"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-black text-text-primary leading-none">
                  {shopSettings?.preparationTime || '15 mins'}
                </span>
                <ChevronDown size={12} className="text-text-muted shrink-0" />
              </div>
              <p className="text-[11px] font-medium text-text-secondary truncate mt-0.5">
                {profile?.address || (isHindi ? 'अपना पता चुनें' : 'Select your location')}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <PWAInstallButton compact />

            <button
              type="button"
              onClick={toggleLanguage}
              aria-label="Switch Language"
              className="h-8 px-2 rounded-lg bg-bg-sub border border-border-subtle text-text-primary text-[10px] font-black uppercase tracking-wider active:scale-95 transition-all"
            >
              {isHindi ? 'EN' : 'हिं'}
            </button>

            {isAdmin && isAdminPanelAllowed() && (
              <Link
                to="/admin"
                className="h-8 px-2.5 rounded-lg bg-text-primary text-white text-[10px] font-black uppercase tracking-wider flex items-center justify-center active:scale-95 transition-all"
              >
                Admin
              </Link>
            )}

            {isShop && (
              <button
                type="button"
                onClick={() => navigate('/shop-dashboard')}
                aria-label="Shop Panel"
                className="w-8 h-8 rounded-lg bg-primary text-black flex items-center justify-center active:scale-95 transition-all"
              >
                <Store size={15} />
              </button>
            )}

            <Link
              to="/profile"
              aria-label="Profile"
              className="w-8 h-8 bg-bg-sub border border-border-subtle rounded-full flex items-center justify-center overflow-hidden active:scale-95 transition-all"
            >
              {profile?.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt="Profile"
                  className="w-full h-full object-cover"
                />
              ) : (
                <User size={16} className="text-text-secondary" />
              )}
            </Link>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/search')}
          className="w-full h-10 rounded-xl bg-bg-sub border border-border-subtle flex items-center px-3 gap-2.5 text-left active:scale-[0.99] transition-transform overflow-hidden"
        >
          <Search size={16} className="text-text-muted shrink-0" />
          <div className="flex items-center gap-1 text-xs font-medium text-text-muted truncate">
            <span>{isHindi ? 'खोजें' : 'Search'}</span>
            <span className="relative inline-flex h-5 items-center overflow-hidden min-w-[72px]">
              <AnimatePresence mode="wait">
                <motion.span
                  key={`${language}-${hintIndex}`}
                  initial={{ y: 12, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -12, opacity: 0 }}
                  transition={{ duration: 0.22, ease: 'easeOut' }}
                  className="font-semibold text-text-secondary"
                >
                  {hints[hintIndex]}
                </motion.span>
              </AnimatePresence>
            </span>
          </div>
        </button>
      </div>

      <LocationPickerModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        title={isHindi ? 'अपना पता चुनें' : 'Set Delivery Location'}
        initialAddress={profile?.address || ''}
        onConfirm={(newAddress, newCoords) => {
          updateProfile({ address: newAddress });
          updateUserLocation(newCoords);
          toast.success(isHindi ? 'पता सेव हो गया!' : 'Location saved!');
        }}
      />
    </header>
  );
};

export default Header;
