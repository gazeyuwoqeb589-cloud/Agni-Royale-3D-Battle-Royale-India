import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from './usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="font-display flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#182230] bg-[#22c55e] px-3.5 py-2 text-sm font-bold text-[#0f172a] shadow-[0_3px_0_rgba(15,23,42,0.3)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5"
      >
        <Download className="h-4 w-4" strokeWidth={2.8} />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="font-display flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#182230] bg-[#fffaf0] px-3 py-1.5 text-xs font-bold text-[#0f172a] shadow-[0_3px_0_rgba(15,23,42,0.22)]"
        >
          <Download className="h-3.5 w-3.5" />
          Install iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="modal-pop w-full max-w-xs rounded-2xl border-2 border-[#182230] bg-[#fffaf0] p-5 text-center text-[#0f172a]">
              <h3 className="font-display text-xl font-bold">Install on iPhone</h3>
              <p className="mt-2 text-xs font-semibold text-[#475569]">
                1. Tap the <strong>Share</strong> button in Safari.
                <br />
                2. Tap <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="font-display mt-4 w-full cursor-pointer rounded-xl border-2 border-[#182230] bg-[#ff6b2b] py-2 text-sm font-bold text-white"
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
