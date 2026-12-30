import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Crosshair,
  Flame,
  Footprints,
  Heart,
  Mic,
  Package,
  RotateCw,
  Shield,
  Smile,
  Sparkles,
  Users,
  X,
} from 'lucide-react';

interface HowToPlayModalProps {
  onClose: () => void;
}

const CONTROL_CARDS = [
  {
    icon: Flame,
    bg: '#ff5a26',
    title: 'FIRE (Goli Chalao)',
    keyHint: 'Left Click / Red Button',
    desc: 'Crosshair enemy par rakhkar laal FIRE button dabao. Lagatar dabaye rakhoge to automatic firing hogi!',
  },
  {
    icon: Shield,
    bg: '#0284c7',
    title: 'GLOO WALL (Shield Deewar)',
    keyHint: 'G Key / Blue Shield',
    desc: 'Ek tap mein turant mazboot barf-shield deewar lagti hai! Yeh enemy ki goli rokta hai, aapke peeche se vision block karta hai aur heal karte waqt safety cover deta hai.',
  },
  {
    icon: Package,
    bg: '#ca8a04',
    title: 'AMMO (Goli Kahan Milegi?)',
    keyHint: 'Auto-Pickup (Yellow Box)',
    desc: 'Chamakte Golden-Yellow AMMO box ke paas jao — sabhi guns mein goli auto bhar jayegi! Mare hue enemy ke death crate aur Vending Machine (100 Tokens) se bhi ammo milega.',
  },
  {
    icon: Footprints,
    bg: '#f97316',
    title: 'RUN & MOVE',
    keyHint: 'WASD / Left Joystick + Shift',
    desc: 'Left joystick ya WASD se chalo. RUN / Shift dabao tez daudne ke liye. Right side drag karke aaspaas dekho aur aim set karo.',
  },
  {
    icon: Crosshair,
    bg: '#334155',
    title: 'SCOPE (Zoom Aim)',
    keyHint: 'Right Click / SCOPE',
    desc: 'Door ke enemy par accurate headshot maarne ke liye SCOPE button dabao. Sniper aur AR mein zoom best kaam karta hai.',
  },
  {
    icon: RotateCw,
    bg: '#475569',
    title: 'RELOAD (Gun Bharo)',
    keyHint: 'R Key / RELOAD',
    desc: 'Magazine khatam hone se pehle RELOAD dabao. Agar goli bilkul khatam ho jaye to Yellow AMMO crate ya SHOP dhoondo.',
  },
  {
    icon: Heart,
    bg: '#16a34a',
    title: 'HEAL (Medkit)',
    keyHint: 'H Key / HEAL',
    desc: 'HP kam ho to pehle GLOO WALL lagao, fir HEAL dabakar Medkit lagao (+65 HP milega).',
  },
  {
    icon: ArrowUp,
    bg: '#eab308',
    title: 'JUMP & CROUCH',
    keyHint: 'Space / C Key',
    desc: 'JUMP se deewar/goli se bacho aur parachute kholo. CROUCH se chhote cover aur Gloo Wall ke peeche chhupo.',
  },
  {
    icon: Sparkles,
    bg: '#f59e0b',
    title: 'CHARACTER SKILL',
    keyHint: 'E Key / SKILL',
    desc: 'Har character ki special ability hoti hai (jaise heal aura ya fast speed). Cooldown khatam hone par dabao!',
  },
  {
    icon: Smile,
    bg: '#a855f7',
    title: 'EMOTE (Dance)',
    keyHint: 'B Key / EMOTE',
    desc: 'Lobby ya match mein jeetne ke baad mast dance emote karne ke liye EMOTE button dabao.',
  },
  {
    icon: Users,
    bg: '#0d9488',
    title: 'UID & FRIENDS (Saath Khelo)',
    keyHint: 'Profile / Friends',
    desc: 'Apni 9-digit UID copy karke dost ko bhejo, ya dost ki UID search karke Friend Request bhejo. Group Invite / Custom Room se dono same live match mein aa sakte ho!',
  },
  {
    icon: Mic,
    bg: '#059669',
    title: 'MIC (Real Voice Chat)',
    keyHint: 'Top Bar MIC Button',
    desc: 'Online room mein MIC ON karke dost se live voice chat karo! Permission Allow karne ke liye upar 🔒 Lock icon → Permissions → Microphone → Allow karo (ya Phone Settings → Apps → Chrome → Permissions → Microphone).',
  },
];

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ onClose }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/80 p-2 sm:p-4"
    onClick={onClose}
  >
    <div
      className="modal-pop flex max-h-[92vh] w-full max-w-[780px] flex-col overflow-hidden rounded-3xl border-[3px] border-[#facc15] bg-[#0f172a] text-white shadow-2xl"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between border-b border-white/15 bg-[#1e293b] px-4 py-2.5">
        <div>
          <h2 className="font-display text-base font-bold text-[#facc15] sm:text-xl">
            Kaise Khelein? · Controls Guide
          </h2>
          <p className="text-[10px] font-semibold text-[#7dd3fc] sm:text-xs">
            FIRE, GLOO WALL, AMMO, UID aur MIC sab ek jagah samjho!
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="overflow-y-auto p-3 sm:p-4">
        {/* Highlight Callout for Top 3 Most Asked Questions */}
        <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#ff5a26] bg-[#ff5a26]/15 p-2.5 text-center">
            <div className="text-[11px] font-black text-[#ffedd5]">1. FIRE Button</div>
            <div className="mt-0.5 text-[10px] font-semibold text-white/85">
              Right side ka bada <span className="font-black text-[#fb923c]">LAAL</span> button dabao goli chalane ke liye!
            </div>
          </div>
          <div className="rounded-2xl border border-[#38bdf8] bg-[#0284c7]/20 p-2.5 text-center">
            <div className="text-[11px] font-black text-[#e0f2fe]">2. GLOO WALL</div>
            <div className="mt-0.5 text-[10px] font-semibold text-white/85">
              <span className="font-black text-[#7dd3fc]">NEELA Shield</span> dabate hi bullet-proof deewar lag jayegi!
            </div>
          </div>
          <div className="rounded-2xl border border-[#facc15] bg-[#ca8a04]/20 p-2.5 text-center">
            <div className="text-[11px] font-black text-[#fef08a]">3. AMMO Box</div>
            <div className="mt-0.5 text-[10px] font-semibold text-white/85">
              Chamakta <span className="font-black text-[#fde047]">YELLOW Box</span> = sab guns ki goli auto-pickup!
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {CONTROL_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="flex items-start gap-2.5 rounded-2xl border border-white/15 bg-white/5 p-2.5"
              >
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-white/25 text-white"
                  style={{ backgroundColor: card.bg }}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-display text-xs font-bold text-white">{card.title}</span>
                    <span className="rounded bg-white/15 px-1.5 py-0.5 text-[9px] font-black text-[#facc15]">
                      {card.keyHint}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[10px] leading-snug font-medium text-white/80">
                    {card.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-[#38bdf8]/40 bg-[#0c4a6e]/40 px-3 py-2 text-[10px] text-white/90">
          <div className="flex items-center gap-2">
            <ArrowDown className="h-4 w-4 shrink-0 text-[#38bdf8]" />
            <span>
              <strong>Pro Tip:</strong> Enemy dikhte hi pehle <span className="text-[#7dd3fc]">GLOO WALL</span> lagao, fir cover se nikal ke <span className="text-[#fb923c]">FIRE</span> karo!
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="font-display shrink-0 cursor-pointer rounded-xl border-2 border-[#182230] bg-[#facc15] px-4 py-1.5 text-xs font-black text-[#0f172a]"
          >
            SAMJH GAYA!
          </button>
        </div>
      </div>
    </div>
  </div>
);
