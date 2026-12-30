import React, { useEffect, useState } from 'react';
import { Maximize2, Smartphone } from 'lucide-react';

export const RotateOverlay: React.FC = () => {
  const [isPortrait, setIsPortrait] = useState(false);

  useEffect(() => {
    const check = () => {
      // Strictly block portrait orientation on mobile / tablet / narrow screens
      const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 1024;
      setIsPortrait(portrait);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  const handleLockLandscape = async () => {
    try {
      const docEl = document.documentElement as HTMLElement & {
        requestFullscreen?: () => Promise<void>;
        webkitRequestFullscreen?: () => Promise<void>;
      };
      if (!document.fullscreenElement) {
        if (docEl.requestFullscreen) await docEl.requestFullscreen();
        else if (docEl.webkitRequestFullscreen) await docEl.webkitRequestFullscreen();
      }
      const orient = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
      if (orient && orient.lock) {
        await orient.lock('landscape');
      }
    } catch {
      // Some browsers restrict orientation.lock until user rotates device
    }
  };

  if (!isPortrait) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-gradient-to-b from-[#071120] via-[#0f1f3d] to-[#071120] p-6 text-center text-white"
      style={{ touchAction: 'none' }}
    >
      <img
        src="/agni-logo.png"
        alt="Agni Royale"
        className="mb-4 h-24 w-24 rounded-3xl border-[3px] border-[#facc15] shadow-[0_0_28px_rgba(250,204,21,0.35)]"
      />
      <div className="font-display text-2xl font-bold tracking-wider text-[#facc15]">
        AGNI ROYALE
      </div>
      <div className="text-[11px] font-bold tracking-widest text-[#38bdf8] uppercase">
        Made by Anurag · @itsanurag___07
      </div>

      <div className="mt-6 flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-[#38bdf8]/70 bg-[#0f172a]/80">
        <Smartphone className="phone-rotate-anim h-11 w-11 text-[#facc15]" strokeWidth={2.2} />
      </div>

      <h2 className="font-display mt-4 text-2xl font-bold tracking-wide text-white">
        कृपया फोन रोटेट करें!
      </h2>
      <p className="mt-2 max-w-xs text-sm font-semibold text-[#cbd5e1]">
        Agni Royale सिर्फ़ <strong>Landscape (टेढ़े)</strong> मोड में चलता है। गेम खेलने के लिए अपना फोन घुमाएँ।
      </p>

      <button
        type="button"
        onClick={handleLockLandscape}
        className="font-display mt-6 flex w-full max-w-[260px] cursor-pointer items-center justify-center gap-2 rounded-2xl border-[3px] border-[#182230] bg-gradient-to-r from-[#facc15] to-[#fb923c] px-5 py-3 text-base font-black text-[#0f172a] shadow-[0_5px_0_rgba(15,23,42,0.5)] active:translate-y-0.5"
      >
        <Maximize2 className="h-5 w-5" />
        Rotate &amp; Fullscreen
      </button>
    </div>
  );
};
