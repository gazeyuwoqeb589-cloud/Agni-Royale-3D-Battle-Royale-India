import React, { useEffect, useState } from 'react';
import { Snowflake, Sparkles } from 'lucide-react';

interface GameIntroOverlayProps {
  onEnterLobby: () => void;
}

type IntroStage = 'brand' | 'loading1' | 'loading2' | 'tap';

export const GameIntroOverlay: React.FC<GameIntroOverlayProps> = ({ onEnterLobby }) => {
  const [stage, setStage] = useState<IntroStage>('brand');
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (stage === 'brand') {
      const t = window.setTimeout(() => {
        setStage('loading1');
        setProgress(0);
      }, 1150);
      return () => window.clearTimeout(t);
    }
    if (stage === 'loading1') {
      const iv = window.setInterval(() => {
        setProgress((p) => {
          if (p >= 100) {
            window.clearInterval(iv);
            setStage('loading2');
            return 0;
          }
          return Math.min(100, p + 12);
        });
      }, 75);
      return () => window.clearInterval(iv);
    }
    if (stage === 'loading2') {
      const iv = window.setInterval(() => {
        setProgress((p) => {
          if (p >= 100) {
            window.clearInterval(iv);
            setStage('tap');
            return 100;
          }
          return Math.min(100, p + 10);
        });
      }, 70);
      return () => window.clearInterval(iv);
    }
  }, [stage]);

  if (stage === 'brand') {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#090d16] text-white">
        <div className="flex flex-col items-center gap-3 animate-pulse">
          <img
            src="/agni-logo.png"
            alt="Agni Royale"
            className="h-20 w-20 rounded-3xl border-[3px] border-[#facc15] object-cover shadow-[0_0_40px_rgba(250,204,21,0.45)] sm:h-24 sm:w-24"
          />
          <div className="font-display text-3xl font-black tracking-[0.2em] text-[#facc15] sm:text-4xl">
            AGNI STUDIOS
          </div>
          <div className="text-[11px] font-bold tracking-[0.35em] text-[#7dd3fc] uppercase">
            Created By Anurag · @itsanurag___07
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between overflow-hidden bg-gradient-to-b from-[#0b192c] via-[#132f54] to-[#0f172a] p-5 text-white ${
        stage === 'tap' ? 'cursor-pointer' : ''
      }`}
      onClick={() => {
        if (stage === 'tap') onEnterLobby();
      }}
    >
      {/* Subtle Festive Winter Snowflakes Backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {Array.from({ length: 18 }).map((_, i) => (
          <Snowflake
            key={i}
            className="absolute text-white/20 animate-pulse"
            style={{
              left: `${(i * 17 + 5) % 96}%`,
              top: `${(i * 23 + 8) % 90}%`,
              width: `${14 + (i % 3) * 10}px`,
              height: `${14 + (i % 3) * 10}px`,
              animationDelay: `${(i % 5) * 0.35}s`,
            }}
          />
        ))}
      </div>

      {/* Top Edition Strip */}
      <div className="relative z-10 flex w-full items-center justify-between">
        <div className="flex items-center gap-2 rounded-xl border border-[#facc15]/60 bg-[#0f172a]/70 px-3 py-1">
          <Snowflake className="h-3.5 w-3.5 text-[#7dd3fc]" />
          <span className="font-display text-[10px] font-black tracking-wider text-[#facc15] uppercase sm:text-xs">
            Winter Christmas Update
          </span>
        </div>
        <div className="text-[10px] font-bold text-white/60">v2.5 · INDIA</div>
      </div>

      {/* Center Hero Title */}
      <div className="relative z-10 flex flex-col items-center text-center">
        <img
          src="/agni-logo.png"
          alt="Agni Royale"
          className="mb-3 h-20 w-20 rounded-3xl border-[3px] border-[#facc15] object-cover shadow-[0_0_50px_rgba(56,189,248,0.45)] sm:h-28 sm:w-28"
        />
        <h1 className="font-display text-4xl font-black tracking-wider text-[#facc15] drop-shadow-[0_4px_0_rgba(15,23,42,0.9)] sm:text-6xl">
          AGNI ROYALE
        </h1>
        <p className="mt-1 flex items-center gap-1.5 text-xs font-extrabold tracking-[0.22em] text-[#bae6fd] uppercase sm:text-sm">
          <Sparkles className="h-3.5 w-3.5 text-[#facc15]" />
          Battleground Winter Edition
          <Sparkles className="h-3.5 w-3.5 text-[#facc15]" />
        </p>

        {stage === 'tap' && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEnterLobby();
            }}
            className="font-display mt-6 cursor-pointer rounded-2xl border-[3px] border-[#fef08a] bg-gradient-to-r from-[#ff5a26] to-[#f97316] px-10 py-3 text-xl font-black tracking-widest text-white shadow-[0_6px_0_rgba(15,23,42,0.65)] transition-transform hover:scale-105 active:translate-y-1 animate-pulse sm:text-2xl"
          >
            TAP TO BEGIN
          </button>
        )}
      </div>

      {/* Bottom Loading Bar / Tip */}
      <div className="relative z-10 w-full max-w-[460px] text-center">
        {stage === 'loading1' || stage === 'loading2' ? (
          <>
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-black text-[#e0f2fe]">
              <span>
                {stage === 'loading1'
                  ? 'Checking Winter Event Updates...'
                  : 'Loading Enterable Houses, Guns & Airdrops...'}
              </span>
              <span className="tabular-nums text-[#facc15]">{progress}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full border border-white/25 bg-[#0f172a]/85">
              <div
                className="h-full bg-gradient-to-r from-[#38bdf8] via-[#facc15] to-[#ff5a26] transition-all duration-75"
                style={{ width: `${progress}%` }}
              />
            </div>
          </>
        ) : (
          <div className="text-[11px] font-bold tracking-wider text-[#e0f2fe]/85">
            Screen par kahin bhi tap karo Lobby mein jaane ke liye!
          </div>
        )}
      </div>
    </div>
  );
};
