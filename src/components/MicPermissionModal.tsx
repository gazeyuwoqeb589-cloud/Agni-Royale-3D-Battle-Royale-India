import React from 'react';
import { Lock, Mic, RefreshCw, Settings, Smartphone, X } from 'lucide-react';

interface MicPermissionModalProps {
  errorMessage?: string | null;
  onRetryMic: () => void;
  onClose: () => void;
}

export const MicPermissionModal: React.FC<MicPermissionModalProps> = ({
  errorMessage,
  onRetryMic,
  onClose,
}) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/82 p-2.5 sm:p-4"
    onClick={onClose}
  >
    <div
      className="modal-pop flex max-h-[92vh] w-full max-w-[540px] flex-col overflow-hidden rounded-3xl border-[3px] border-[#4ade80] bg-[#0f172a] text-white shadow-2xl"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between border-b border-white/15 bg-[#14532d] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#22c55e] text-[#0f172a]">
            <Mic className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm font-black text-[#fef08a] sm:text-base">
              Mic Permission Kaise Allow Karein?
            </h2>
            <p className="text-[10px] font-semibold text-[#bbf7d0]">
              Online Voice Chat ON karne ka asaan tarika
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="overflow-y-auto p-3.5 sm:p-4">
        {errorMessage && (
          <div className="mb-3 rounded-xl border border-[#f87171] bg-[#7f1d1d]/70 px-3 py-2 text-[11px] font-bold text-[#fecaca]">
            {errorMessage}
          </div>
        )}

        <div className="flex flex-col gap-2.5 text-[11px] leading-snug sm:text-xs">
          {/* Step 1: Chrome Address Bar */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-white/15 bg-white/5 p-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0284c7] text-white">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <div className="font-display font-bold text-[#7dd3fc]">
                Step 1: Browser mein Lock / Settings icon dabao
              </div>
              <p className="mt-0.5 text-white/85">
                Upar URL address bar ke left side mein <strong>🔒 Lock</strong> (ya tune/sliders) icon par tap karo →{' '}
                <strong>Permissions</strong> → <strong>Microphone</strong> ko <span className="font-black text-[#4ade80]">Allow</span> karo.
              </p>
            </div>
          </div>

          {/* Step 2: Android Phone Settings */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-white/15 bg-white/5 p-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#f59e0b] text-[#0f172a]">
              <Smartphone className="h-4 w-4" />
            </div>
            <div>
              <div className="font-display font-bold text-[#fde047]">
                Step 2: Phone Settings mein Chrome Mic ON karo
              </div>
              <p className="mt-0.5 text-white/85">
                Agar popup na aaye ya Block ho gaya ho to: <strong>Phone Settings → Apps → Chrome → Permissions → Microphone → Allow only while using the app</strong> select karo.
              </p>
            </div>
          </div>

          {/* Step 3: Reload & Tap Mic */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-white/15 bg-white/5 p-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#16a34a] text-white">
              <RefreshCw className="h-4 w-4" />
            </div>
            <div>
              <div className="font-display font-bold text-[#86efac]">
                Step 3: Page Refresh karke MIC dabao
              </div>
              <p className="mt-0.5 text-white/85">
                Allow karne ke baad ek baar browser page <strong>Refresh</strong> karo, phir <strong>Online</strong> mode mein top bar ka <strong>MIC</strong> button dabao — jab screen par <strong>Allow</strong> aaye to tap kar do!
              </p>
            </div>
          </div>

          {/* Embedded Preview Note */}
          <div className="flex items-start gap-2 rounded-xl border border-[#38bdf8]/40 bg-[#0c4a6e]/40 px-3 py-2 text-[10px] text-[#e0f2fe]">
            <Settings className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7dd3fc]" />
            <span>
              <strong>PC / Laptop:</strong> Address bar ke <strong>🔒</strong> icon → Microphone → <strong>Allow</strong>. Agar app preview iframe mein mic block dikhaye to Shared link ko directly Chrome browser mein khol kar khelo.
            </span>
          </div>
        </div>

        <div className="mt-3.5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="font-display cursor-pointer rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white"
          >
            Baad mein
          </button>
          <button
            type="button"
            onClick={() => {
              onRetryMic();
              onClose();
            }}
            className="font-display flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#182230] bg-[#22c55e] px-4 py-2 text-xs font-black text-[#0f172a] shadow-md active:scale-95"
          >
            <Mic className="h-3.5 w-3.5" /> ALLOW MIC NOW
          </button>
        </div>
      </div>
    </div>
  </div>
);
