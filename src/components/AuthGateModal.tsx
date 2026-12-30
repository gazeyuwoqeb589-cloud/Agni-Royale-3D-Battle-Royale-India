import React, { useState } from 'react';
import { ShieldCheck, Sparkles, UserCheck } from 'lucide-react';

interface AuthGateModalProps {
  authError?: string | null;
  onGoogleSignIn: () => Promise<void>;
  onContinueAsGuest: () => void;
}

export const AuthGateModal: React.FC<AuthGateModalProps> = ({
  authError,
  onGoogleSignIn,
  onContinueAsGuest,
}) => {
  const [signingIn, setSigningIn] = useState(false);

  const handleGoogleClick = async () => {
    if (signingIn) return;
    setSigningIn(true);
    try {
      await onGoogleSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#020617]/82 p-3 backdrop-blur-sm">
      <div className="modal-pop relative flex w-full max-w-[440px] flex-col items-center overflow-hidden rounded-3xl border-[3px] border-[#facc15] bg-gradient-to-b from-[#0f172a] via-[#111827] to-[#090d16] p-4 text-center text-white shadow-[0_14px_40px_rgba(0,0,0,0.65)] sm:p-6">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-[#facc15] to-transparent" />

        {/* Header Row: compact on mobile landscape */}
        <div className="flex items-center gap-3">
          <img
            src="/agni-logo.png"
            alt="Agni Royale"
            className="h-12 w-12 rounded-2xl border-2 border-[#facc15] object-cover shadow-[0_0_24px_rgba(250,204,21,0.35)] sm:h-14 sm:w-14"
          />
          <div className="text-left">
            <h2 className="font-display text-2xl font-black tracking-wider text-[#facc15] sm:text-3xl">
              AGNI ROYALE
            </h2>
            <p className="flex items-center gap-1 text-[11px] font-bold tracking-wide text-[#7dd3fc] uppercase">
              <Sparkles className="h-3 w-3 text-[#facc15]" />
              Sign Up to Save Account
            </p>
          </div>
        </div>

        <p className="mt-3 text-xs font-semibold leading-snug text-white/85 sm:text-sm">
          Apne <strong>Coins, Diamonds, Skins, Rank</strong> aur <strong>Online Squad</strong> ko safe rakhne ke liye pehle Google se Sign In karein.
        </p>

        {authError && (
          <div className="mt-2.5 w-full rounded-xl border border-[#ef4444]/60 bg-[#7f1d1d]/50 px-3 py-1.5 text-xs font-bold text-[#fecaca]">
            {authError}
          </div>
        )}

        {/* Primary Action: Official Google Sign-In */}
        <button
          type="button"
          disabled={signingIn}
          onClick={() => void handleGoogleClick()}
          className="font-display mt-4 flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl border-2 border-[#182230] bg-white px-4 py-3 text-base font-black text-[#0f172a] shadow-[0_4px_0_rgba(250,204,21,0.9)] transition-transform hover:scale-[1.01] active:translate-y-0.5 disabled:opacity-60 sm:text-lg"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#f1f5f9] text-sm font-black">
            <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
          </span>
          {signingIn ? 'Opening Google...' : 'Continue with Google'}
        </button>

        {/* Secondary Action: Guest Mode */}
        <button
          type="button"
          disabled={signingIn}
          onClick={onContinueAsGuest}
          className="font-display mt-2.5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-white/25 bg-white/10 px-4 py-2.5 text-sm font-black text-white transition-colors hover:bg-white/20 active:scale-[0.99] disabled:opacity-50"
        >
          <UserCheck className="h-4 w-4 text-[#facc15]" />
          Play as Guest (Baad me Sign Up karein)
        </button>

        <div className="mt-3 flex items-center justify-center gap-1.5 text-[10px] font-bold text-[#94a3b8]">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#4ade80]" />
          <span>Safe Official Google Login · Guest me account data kho sakta hai</span>
        </div>
      </div>
    </div>
  );
};
