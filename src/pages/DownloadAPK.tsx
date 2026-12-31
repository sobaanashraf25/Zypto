import React from 'react';
import { ArrowLeft, CheckCircle2, ShieldCheck, Share2, MoreVertical } from 'lucide-react';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { useSafeBack } from '../lib/backHandler';

const DownloadAPK: React.FC = () => {
  const safeBack = useSafeBack('/profile');

  return (
    <div className="min-h-screen bg-bg-main pb-28 max-w-md mx-auto">
      <div
        className="bg-bg-glass backdrop-blur-xl border-b border-border-subtle px-4 py-4 flex items-center gap-3 sticky top-0 z-40"
        style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
      >
        <button
          type="button"
          onClick={safeBack}
          className="p-2.5 bg-bg-card border border-border-subtle text-text-primary rounded-xl shadow-soft active:scale-95 transition-transform"
          aria-label="Go back"
        >
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-lg font-black text-text-primary tracking-tight">Get App</h1>
      </div>

      <div className="p-4 space-y-5">
        <div className="bg-bg-card border border-border-subtle rounded-3xl p-6 text-center shadow-soft space-y-3">
          <img
            src="/zypto-logo-dark.png"
            alt="Zypto"
            className="w-20 h-20 rounded-2xl object-contain mx-auto shadow-md"
          />
          <h2 className="text-xl font-black text-text-primary tracking-tight">Zypto</h2>
          <p className="text-xs text-text-secondary max-w-[260px] mx-auto leading-relaxed">
            Install directly to your home screen on Android or iPhone, or use the signed Android APKs.
          </p>
          <div className="pt-2 flex justify-center">
            <PWAInstallButton />
          </div>
        </div>

        <div className="bg-bg-card rounded-3xl p-5 border border-border-subtle shadow-soft space-y-3">
          <h3 className="text-xs font-black uppercase tracking-widest text-text-muted">App Versions</h3>

          <div className="flex items-start gap-3 p-3.5 bg-bg-sub/60 border border-border-subtle rounded-2xl">
            <img src="/zypto-logo.png" alt="Zypto" className="w-9 h-9 rounded-xl object-cover shrink-0" />
            <div>
              <p className="text-sm font-bold text-text-primary">Zypto (Customer App)</p>
              <p className="text-xs text-text-secondary mt-0.5 leading-snug">
                Browse nearby Sherghati shops and place Cash on Delivery orders.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3.5 bg-bg-sub/60 border border-border-subtle rounded-2xl">
            <img src="/zypto-logo.png" alt="Zypto Shop" className="w-9 h-9 rounded-xl object-cover shrink-0" />
            <div>
              <p className="text-sm font-bold text-text-primary">Zypto Shop (Shop Partner App)</p>
              <p className="text-xs text-text-secondary mt-0.5 leading-snug">
                Separate signed APK for shop owners to manage orders and inventory.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3.5 bg-bg-sub/60 border border-border-subtle rounded-2xl">
            <img src="/zypto-logo.png" alt="Zypto Rider" className="w-9 h-9 rounded-xl object-cover shrink-0" />
            <div>
              <p className="text-sm font-bold text-text-primary">Zypto Rider (Delivery Partner App)</p>
              <p className="text-xs text-text-secondary mt-0.5 leading-snug">
                Separate signed APK for delivery riders to pick up and deliver orders.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 text-xs text-text-secondary pt-1">
            <ShieldCheck size={15} className="text-accent shrink-0 mt-0.5" />
            <span>Admin access is available only on the website and excluded from all APKs.</span>
          </div>
        </div>

        <div className="bg-bg-card rounded-3xl p-5 border border-border-subtle shadow-soft space-y-3">
          <h3 className="text-xs font-black uppercase tracking-widest text-text-muted">Quick Highlights</h3>
          {[
            'One-tap launch from your home screen',
            'Offline screen if network drops',
            'Live order updates and printable receipts',
          ].map((text, idx) => (
            <div key={idx} className="flex items-center gap-2.5 text-xs font-semibold text-text-secondary">
              <CheckCircle2 size={16} className="text-accent shrink-0" />
              <span>{text}</span>
            </div>
          ))}
        </div>

        <div className="bg-bg-card rounded-3xl p-5 border border-border-subtle shadow-soft space-y-3">
          <h3 className="text-xs font-black uppercase tracking-widest text-text-muted">Install via Browser</h3>
          <div className="space-y-2.5 text-xs text-text-secondary">
            <div className="flex items-start gap-3">
              <span className="w-5 h-5 rounded-md bg-bg-sub border border-border-subtle text-text-primary font-bold flex items-center justify-center shrink-0">1</span>
              <p className="pt-0.5">Open <strong className="text-text-primary">letszypto.vercel.app</strong> in Chrome or Safari.</p>
            </div>
            <div className="flex items-start gap-3">
              <span className="w-5 h-5 rounded-md bg-bg-sub border border-border-subtle text-text-primary font-bold flex items-center justify-center shrink-0">2</span>
              <p className="pt-0.5">
                Tap <MoreVertical size={12} className="inline mx-0.5" /> Menu (Android) or <Share2 size={12} className="inline mx-0.5" /> Share (iPhone).
              </p>
            </div>
            <div className="flex items-start gap-3">
              <span className="w-5 h-5 rounded-md bg-bg-sub border border-border-subtle text-text-primary font-bold flex items-center justify-center shrink-0">3</span>
              <p className="pt-0.5">Select <strong className="text-text-primary">Add to Home Screen</strong>.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DownloadAPK;
