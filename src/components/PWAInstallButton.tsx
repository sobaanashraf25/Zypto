import React, { useState } from 'react';
import { Download, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, isNative, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || isNative) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        aria-label="Install Zypto App"
        className={`flex items-center justify-center gap-1.5 rounded-xl bg-accent text-white font-black uppercase tracking-wider shadow-sm active:scale-95 transition-all ${
          compact ? 'px-2.5 py-2 text-[9px]' : 'w-full px-4 py-3 text-xs'
        } ${className}`}
      >
        <Download size={compact ? 13 : 16} />
        <span>{compact ? 'App' : 'Install Zypto App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Install Zypto on iPhone or iPad"
          className={`flex items-center justify-center gap-1.5 rounded-xl bg-gray-900 text-white font-black uppercase tracking-wider shadow-sm active:scale-95 transition-all ${
            compact ? 'px-2.5 py-2 text-[9px]' : 'w-full px-4 py-3 text-xs'
          } ${className}`}
        >
          <Download size={compact ? 13 : 16} />
          <span>{compact ? 'iOS' : 'Add to iPhone Home Screen'}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border border-gray-100"
              style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-black text-gray-900 uppercase tracking-tight">
                  Install on iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-2 rounded-xl bg-gray-100 text-gray-600"
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>
              <ol className="space-y-3 text-sm text-gray-700 font-medium">
                <li className="flex items-center gap-3">
                  <span className="w-7 h-7 rounded-lg bg-primary/20 text-gray-900 flex items-center justify-center shrink-0">
                    <Share size={15} />
                  </span>
                  <span>
                    Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-7 h-7 rounded-lg bg-accent/15 text-accent flex items-center justify-center shrink-0">
                    <PlusSquare size={15} />
                  </span>
                  <span>
                    Scroll down and tap <strong>Add to Home Screen</strong>.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 w-full rounded-2xl bg-gray-900 py-3.5 text-xs font-black uppercase tracking-widest text-white active:scale-95 transition-transform"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
