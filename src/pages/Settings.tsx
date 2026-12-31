import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Bell, Shield, HelpCircle, Info, ChevronRight, Globe, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { useAppContext } from '../context/AppContext';
import { useBackHandler, useSafeBack } from '../lib/backHandler';

const Settings: React.FC = () => {
  const navigate = useNavigate();
  const safeBack = useSafeBack('/profile');
  const { language: currentLanguage, setLanguage: setCurrentLanguage } = useAppContext();
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false);

  useBackHandler(languageMenuOpen, () => setLanguageMenuOpen(false));

  const handleSettingClick = (action: string) => {
    switch(action) {
      case 'notifications':
        navigate('/notifications');
        break;
      case 'language':
        setLanguageMenuOpen(true);
        break;
      case 'privacy':
        navigate('/terms');
        break;
      case 'support':
        navigate('/support');
        break;
      case 'download':
        navigate('/download-app');
        break;
      case 'about':
        navigate('/about');
        break;
      default:
        break;
    }
  };

  const settingsItems = [
    { id: 'language', icon: Globe, label: 'App Language', description: currentLanguage === 'english' ? 'English' : 'हिंदी (Hindi)' },
    { id: 'notifications', icon: Bell, label: 'Notifications', description: 'Manage your alerts' },
    { id: 'privacy', icon: Shield, label: 'Privacy & Security', description: 'Control your data' },
    { id: 'support', icon: HelpCircle, label: 'Help & Support', description: 'Get assistance' },
    { id: 'download', icon: Info, label: 'Download APK', description: 'Get the Android App' },
    { id: 'about', icon: Info, label: 'About Zypto', description: 'Version 1.0.0' },
  ];

  return (
    <div className="bg-gray-50 min-h-screen pb-40 max-w-md mx-auto transition-colors duration-300">
      <div
        className="sticky top-0 z-50 bg-white px-4 py-4 flex items-center gap-3 border-b border-gray-100 shadow-sm"
        style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
      >
        <button type="button" onClick={safeBack} className="p-1 active:scale-90 transition-transform">
          <ArrowLeft size={24} className="text-gray-800" />
        </button>
        <h1 className="text-lg font-black text-gray-900 uppercase tracking-tight italic">Settings</h1>
      </div>

      <div className="p-4 space-y-4">
        <div className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100">
          {settingsItems.map((item, idx) => (
            <button 
              key={item.label}
              onClick={() => handleSettingClick(item.id)}
              className={`w-full flex items-center justify-between p-4 active:bg-gray-50 transition-colors ${idx !== settingsItems.length - 1 ? 'border-b border-gray-50' : ''}`}
            >
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-600">
                  <item.icon size={20} />
                </div>
                <div className="text-left">
                  <h4 className="text-sm font-bold text-gray-800">{item.label}</h4>
                  <p className="text-[10px] text-primary font-black uppercase tracking-widest mt-0.5">{item.description}</p>
                </div>
              </div>
              <ChevronRight size={18} className="text-gray-300" />
            </button>
          ))}
        </div>
      </div>

      {/* Language Modal */}
      <AnimatePresence>
        {languageMenuOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setLanguageMenuOpen(false)}
              className="fixed inset-0 bg-black/60 z-[100]"
            />
            <motion.div 
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
              className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white rounded-t-[2rem] z-[110] p-6 shadow-2xl"
            >
              <h3 className="text-lg font-black uppercase tracking-tight mb-6">Select Language</h3>
              <div className="space-y-3">
                <button 
                  onClick={() => {
                    setCurrentLanguage('english');
                    setLanguageMenuOpen(false);
                    toast.success('Language changed to English');
                  }}
                  className={`w-full flex items-center justify-between p-4 rounded-xl border-2 transition-all ${currentLanguage === 'english' ? 'border-primary bg-primary/5' : 'border-border-subtle bg-bg-card'}`}
                >
                  <span className="font-bold">English</span>
                  {currentLanguage === 'english' && <Check size={20} className="text-primary" />}
                </button>
                <button 
                  onClick={() => {
                    setCurrentLanguage('hindi');
                    setLanguageMenuOpen(false);
                    toast.success('भाषा हिंदी में बदल गई');
                  }}
                  className={`w-full flex items-center justify-between p-4 rounded-xl border-2 transition-all ${currentLanguage === 'hindi' ? 'border-primary bg-primary/5' : 'border-border-subtle bg-bg-card'}`}
                >
                  <span className="font-bold">हिंदी (Hindi)</span>
                  {currentLanguage === 'hindi' && <Check size={20} className="text-primary" />}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Settings;
