import React from 'react';
import { motion } from 'motion/react';
import { Smartphone, Download, CheckCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const DownloadAPKBanner: React.FC = () => {
  const navigate = useNavigate();
  
  const handleDownload = () => {
    navigate('/download-app');
  };

  return (
    <div className="px-4 sm:px-6 py-6 sm:py-8">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true }}
        className="bg-gradient-to-br from-bg-card to-bg-sub rounded-[2.5rem] p-6 sm:p-8 border border-border-subtle shadow-xl relative overflow-hidden group"
      >
        {/* Decorative elements */}
        <div className="absolute -top-10 -right-10 w-40 h-40 bg-primary/10 rounded-full blur-3xl group-hover:bg-primary/20 transition-colors" />
        <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-blue-500/10 rounded-full blur-3xl group-hover:bg-blue-500/20 transition-colors" />

        <div className="relative z-10 flex flex-col gap-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-primary/10 rounded-2xl flex items-center justify-center text-primary border border-primary/20 shadow-inner">
              <Smartphone size={28} />
            </div>
            <div className="flex flex-col">
              <h2 className="text-xl font-display font-bold text-text-primary italic">Native App</h2>
              <span className="text-[10px] font-black text-text-muted uppercase tracking-[0.2em]">Android Version 2.1.0</span>
            </div>
          </div>

          <p className="text-sm text-text-muted font-medium leading-relaxed">
            Get the full Zypto experience with our premium Android app. Faster ordering, live notifications, and exclusive offline rewards.
          </p>

          <div className="space-y-3">
            {[
              "Faster performance",
              "Exclusive app-only discounts",
              "Real-time GPS tracking"
            ].map((feature, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-green-500" />
                <span className="text-xs font-bold text-text-primary/80">{feature}</span>
              </div>
            ))}
          </div>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleDownload}
            className="w-full h-14 bg-primary text-white rounded-2xl flex items-center justify-center gap-3 shadow-lg shadow-primary/30 font-display font-bold tracking-tight text-lg"
          >
            <Download size={20} />
            Download APK
          </motion.button>
        </div>
      </motion.div>
    </div>
  );
};

export default DownloadAPKBanner;
