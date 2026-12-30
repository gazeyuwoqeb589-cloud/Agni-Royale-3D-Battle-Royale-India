import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Crosshair,
  Flame,
  Footprints,
  Heart,
  RotateCw,
  Shield,
  ShoppingBag,
  Smile,
  Sparkles,
  X,
} from 'lucide-react';
import { EMOTES, type EmoteId, type MatchPhase } from '../game/types';

interface TouchControlsProps {
  phase: MatchPhase;
  medkits: number;
  glooWalls: number;
  unlimitedGloo: boolean;
  skillCooldown: number;
  skillActiveTimer: number;
  parachuteOpen: boolean;
  ads: boolean;
  sprinting: boolean;
  crouching: boolean;
  nearbyVendingName?: string | null;
  nearbyReviveName?: string | null;
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onFire: (firing: boolean) => void;
  onJump: () => void;
  onToggleSprint: () => void;
  onToggleCrouch: () => void;
  onReload: () => void;
  onHeal: () => void;
  onGlooWall: () => void;
  onActiveSkill: () => void;
  onToggleAds: () => void;
  onOpenVending?: () => void;
  onRevive?: () => void;
  onEmote: (emoteId: Exclude<EmoteId, 'none'>) => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  phase,
  medkits,
  glooWalls,
  unlimitedGloo,
  skillCooldown,
  skillActiveTimer,
  parachuteOpen,
  ads,
  sprinting,
  crouching,
  nearbyVendingName,
  nearbyReviveName,
  onMove,
  onLook,
  onFire,
  onJump,
  onToggleSprint,
  onToggleCrouch,
  onReload,
  onHeal,
  onGlooWall,
  onActiveSkill,
  onToggleAds,
  onOpenVending,
  onRevive,
  onEmote,
}) => {
  const joyId = useRef<number | null>(null);
  const joyCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const knobRef = useRef<HTMLDivElement | null>(null);
  const lookId = useRef<number | null>(null);
  const lookLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const fireId = useRef<number | null>(null);
  const fireLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [emoteOpen, setEmoteOpen] = useState(false);

  // Safety cleanup: never leave look/joystick/fire pointer IDs stuck after permission popups, gestures, or notifications!
  useEffect(() => {
    const resetAllPointers = () => {
      lookId.current = null;
      if (joyId.current !== null) {
        joyId.current = null;
        if (knobRef.current) knobRef.current.style.transform = 'translate(0px, 0px)';
        onMove(0, 0);
      }
      if (fireId.current !== null) {
        fireId.current = null;
        onFire(false);
      }
    };
    const onGlobalPointerEnd = (e: PointerEvent) => {
      if (lookId.current === e.pointerId) lookId.current = null;
      if (joyId.current === e.pointerId) {
        joyId.current = null;
        if (knobRef.current) knobRef.current.style.transform = 'translate(0px, 0px)';
        onMove(0, 0);
      }
      if (fireId.current === e.pointerId) {
        fireId.current = null;
        onFire(false);
      }
    };
    window.addEventListener('pointerup', onGlobalPointerEnd);
    window.addEventListener('pointercancel', onGlobalPointerEnd);
    window.addEventListener('blur', resetAllPointers);
    document.addEventListener('visibilitychange', resetAllPointers);
    return () => {
      window.removeEventListener('pointerup', onGlobalPointerEnd);
      window.removeEventListener('pointercancel', onGlobalPointerEnd);
      window.removeEventListener('blur', resetAllPointers);
      document.removeEventListener('visibilitychange', resetAllPointers);
    };
  }, [onMove, onFire]);

  if (phase !== 'playing' && phase !== 'warmup' && phase !== 'skydive') return null;
  const inCombat = phase === 'playing' || phase === 'warmup';

  const handleJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    joyId.current = e.pointerId;
    joyCenter.current = { x: rect.left + rect.width * 0.5, y: rect.top + rect.height * 0.5 };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore unsupported capture edge case
    }
    updateJoy(e.clientX, e.clientY);
  };

  const updateJoy = (cx: number, cy: number) => {
    const maxR = 42;
    const dx = cx - joyCenter.current.x;
    const dy = cy - joyCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const nx = dist > 0.01 ? (dx / dist) * (clamped / maxR) : 0;
    const ny = dist > 0.01 ? (dy / dist) * (clamped / maxR) : 0;
    if (knobRef.current) knobRef.current.style.transform = `translate(${nx * maxR}px, ${ny * maxR}px)`;
    onMove(nx, -ny);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyId.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyId.current !== e.pointerId) return;
    joyId.current = null;
    if (knobRef.current) knobRef.current.style.transform = 'translate(0px, 0px)';
    onMove(0, 0);
  };

  const handleLookStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyId.current === e.pointerId || fireId.current === e.pointerId) return;
    lookId.current = e.pointerId;
    lookLast.current = { x: e.clientX, y: e.clientY };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Safe fallback; global pointer handlers still track lift
    }
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookId.current !== e.pointerId) return;
    const dx = e.clientX - lookLast.current.x;
    const dy = e.clientY - lookLast.current.y;
    lookLast.current = { x: e.clientX, y: e.clientY };
    if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) {
      onLook(dx, dy);
    }
  };

  const handleLookEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookId.current === e.pointerId) lookId.current = null;
  };

  const handleFireStart = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    fireId.current = e.pointerId;
    fireLast.current = { x: e.clientX, y: e.clientY };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Safe fallback
    }
    onFire(true);
  };

  const handleFireMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (fireId.current !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - fireLast.current.x;
    const dy = e.clientY - fireLast.current.y;
    fireLast.current = { x: e.clientX, y: e.clientY };
    if (Math.abs(dx) > 0.25 || Math.abs(dy) > 0.25) {
      onLook(dx, dy);
    }
  };

  const handleFireEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (fireId.current === e.pointerId || fireId.current === null) {
      fireId.current = null;
      onFire(false);
    }
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none">
      {/* Full-Screen Aim Drag Pad (behind buttons so dragging anywhere rotates camera smoothly!) */}
      <div
        className="touch-area pointer-events-auto absolute inset-0"
        onPointerDown={handleLookStart}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookEnd}
        onPointerCancel={handleLookEnd}
        onLostPointerCapture={handleLookEnd}
      />

      {/* Emote Wheel Strip Popup */}
      {inCombat && emoteOpen && (
        <div className="pointer-events-auto absolute left-1/2 top-20 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-2xl border-2 border-[#facc15] bg-[#0f172a]/92 px-2.5 py-2 shadow-xl">
          {EMOTES.map((em) => (
            <button
              key={em.id}
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onEmote(em.id);
                setEmoteOpen(false);
              }}
              className="flex flex-col items-center justify-center rounded-xl border border-white/20 bg-white/10 px-2 py-1 text-white active:scale-95"
            >
              <span className="text-lg leading-none">{em.emoji}</span>
              <span className="mt-0.5 text-[8px] font-black">{em.shortLabel}</span>
            </button>
          ))}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              setEmoteOpen(false);
            }}
            className="ml-0.5 flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Left Movement Joystick */}
      <div
        className="ls-touch-joy touch-area pointer-events-auto absolute bottom-6 left-5 z-10 flex h-28 w-28 items-center justify-center rounded-full border-2 border-white/50 bg-[#0f172a]/35"
        onPointerDown={handleJoyStart}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyEnd}
        onPointerCancel={handleJoyEnd}
        onLostPointerCapture={handleJoyEnd}
      >
        <div ref={knobRef} className="ls-touch-knob h-12 w-12 rounded-full border-2 border-[#0f172a] bg-white/85 shadow-md" />
      </div>

      {/* Left Thumb Cluster: RUN + INSTANT GLOO WALL + SKILL + EMOTE */}
      {inCombat && (
        <div className="ls-touch-left-cluster pointer-events-auto absolute bottom-36 left-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onToggleSprint();
            }}
            className={`ls-act-btn touch-area flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 border-[#182230] shadow-md active:scale-90 ${
              sprinting ? 'bg-[#f97316] text-white' : 'bg-[#0f172a]/75 text-[#fde047]'
            }`}
          >
            <Footprints className="h-4 w-4" />
            <span className="text-[8px] font-black">RUN</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onGlooWall();
            }}
            disabled={!unlimitedGloo && glooWalls <= 0}
            className="ls-gloo-btn touch-area flex h-13 w-14 flex-col items-center justify-center rounded-2xl border-2 border-[#e0f2fe] bg-[#0284c7] text-white shadow-[0_3px_0_rgba(15,23,42,0.45)] active:scale-90 disabled:opacity-40"
          >
            <Shield className="h-4 w-4" />
            <span className="text-[7px] font-black leading-tight">GLOO WALL</span>
            <span className="text-[8px] font-black leading-none text-[#fef08a]">{unlimitedGloo ? '∞' : glooWalls}</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onActiveSkill();
            }}
            disabled={skillCooldown > 0}
            className={`ls-act-btn touch-area flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 border-[#182230] text-[#0f172a] shadow-md active:scale-90 disabled:opacity-55 ${
              skillActiveTimer > 0 ? 'bg-[#22c55e]' : 'bg-[#facc15]'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span className="text-[8px] font-black">{skillCooldown > 0 ? `${Math.ceil(skillCooldown)}s` : 'SKILL'}</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              setEmoteOpen((p) => !p);
            }}
            className="ls-act-btn touch-area flex h-11 w-11 flex-col items-center justify-center rounded-full border-2 border-[#182230] bg-[#a855f7] text-white shadow-md active:scale-90"
          >
            <Smile className="h-4 w-4" />
            <span className="text-[7px] font-black">EMOTE</span>
          </button>

          {nearbyVendingName && onOpenVending && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onOpenVending();
              }}
              className="ls-act-btn touch-area flex h-12 w-12 flex-col items-center justify-center rounded-2xl border-2 border-[#182230] bg-[#38bdf8] text-[#0f172a] shadow-md active:scale-90"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="text-[8px] font-black">SHOP</span>
            </button>
          )}

          {nearbyReviveName && onRevive && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onRevive();
              }}
              className="ls-act-btn touch-area flex h-12 w-14 flex-col items-center justify-center rounded-2xl border-2 border-[#182230] bg-[#22c55e] text-[#0f172a] shadow-md active:scale-90"
            >
              <Heart className="h-4 w-4 fill-current" />
              <span className="text-[8px] font-black">REVIVE</span>
            </button>
          )}
        </div>
      )}

      {/* Right Action Buttons: Heal, Scope, Reload, Jump, Crouch, Fire */}
      <div className="ls-touch-right-cluster pointer-events-auto absolute bottom-5 right-4 flex flex-col items-end gap-2">
        <div className="flex items-center gap-2">
          {inCombat && (
            <>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onHeal();
                }}
                disabled={medkits <= 0}
                className="touch-area flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 border-[#182230] bg-[#22c55e]/95 text-white shadow-md active:scale-90 disabled:opacity-40"
              >
                <Heart className="h-3.5 w-3.5 fill-current" />
                <span className="text-[7px] font-black leading-none">HEAL</span>
                <span className="text-[8px] font-black leading-none text-[#fef08a]">{medkits}</span>
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onToggleAds();
                }}
                className={`touch-area flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 border-[#182230] shadow-md active:scale-90 ${
                  ads ? 'bg-[#38bdf8] text-[#0f172a]' : 'bg-[#0f172a]/80 text-white'
                }`}
              >
                <Crosshair className="h-4 w-4" />
                <span className="text-[7px] font-black leading-none mt-0.5">SCOPE</span>
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onReload();
                }}
                className="touch-area flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 border-[#182230] bg-[#0f172a]/80 text-white shadow-md active:scale-90"
              >
                <RotateCw className="h-4 w-4" />
                <span className="text-[7px] font-black leading-none mt-0.5">RELOAD</span>
              </button>
            </>
          )}
        </div>

        <div className="flex items-end gap-2.5">
          {inCombat && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onToggleCrouch();
              }}
              className={`ls-act-btn touch-area flex h-13 w-13 flex-col items-center justify-center rounded-full border-2 border-[#182230] shadow-md active:scale-90 ${
                crouching ? 'bg-[#38bdf8] text-[#0f172a]' : 'bg-[#0f172a]/75 text-white'
              }`}
            >
              <ArrowDown className="h-4 w-4" />
              <span className="text-[7px] font-black">CROUCH</span>
            </button>
          )}

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onJump();
            }}
            className="ls-act-btn touch-area font-display flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 border-[#182230] bg-[#facc15]/95 text-[9px] font-black text-[#0f172a] shadow-md active:scale-90"
          >
            <ArrowUp className="h-4 w-4" />
            <span>{phase === 'skydive' ? (parachuteOpen ? 'GLIDE' : 'CHUTE') : 'JUMP'}</span>
          </button>

          {inCombat && (
            <button
              type="button"
              onPointerDown={handleFireStart}
              onPointerMove={handleFireMove}
              onPointerUp={handleFireEnd}
              onPointerCancel={handleFireEnd}
              onLostPointerCapture={handleFireEnd}
              className="ls-fire-btn touch-area flex h-20 w-20 flex-col items-center justify-center rounded-full border-[3px] border-[#fef08a] bg-[#ff5a26] text-white shadow-[0_4px_0_rgba(15,23,42,0.55)] active:scale-95"
            >
              <Flame className="h-8 w-8 fill-current" />
              <span className="font-display text-[10px] font-black tracking-wider leading-none">FIRE</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
