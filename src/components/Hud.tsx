import React, { useEffect, useRef, useState } from 'react';
import {
  Coins,
  Crosshair,
  Crown,
  Eye,
  Flame,
  Heart,
  HelpCircle,
  Maximize2,
  Mic,
  MicOff,
  Pause,
  Shield,
  ShoppingBag,
  Skull,
  Smile,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CHARACTERS, EMOTES, type EmoteId, type HudSnapshot, WEAPONS } from '../game/types';
import type { VoiceStatus } from '../lib/voiceChat';

interface HudProps {
  snap: HudSnapshot;
  voiceStatus?: VoiceStatus;
  onToggleMic?: () => void;
  onToggleSpeaker?: () => void;
  onOpenGuide: () => void;
  onMinimapReady: (c: HTMLCanvasElement | null) => void;
  onFullMapReady: (c: HTMLCanvasElement | null) => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onJumpPlane: () => void;
  onSelectSlot: (idx: number) => void;
  onHeal: () => void;
  onReload: () => void;
  onGlooWall: () => void;
  onActiveSkill: () => void;
  onOpenVending: () => void;
  onRevive: () => void;
  onEmote: (emoteId: Exclude<EmoteId, 'none'>) => void;
  onStopSpectating: () => void;
  onSkipWarmup?: () => void;
  onOpenMicHelp?: () => void;
}

export const Hud: React.FC<HudProps> = ({
  snap,
  voiceStatus,
  onToggleMic,
  onToggleSpeaker,
  onOpenGuide,
  onMinimapReady,
  onFullMapReady,
  onTogglePause,
  onToggleMute,
  onJumpPlane,
  onSelectSlot,
  onHeal,
  onReload,
  onGlooWall,
  onActiveSkill,
  onOpenVending,
  onRevive,
  onEmote,
  onStopSpectating,
  onSkipWarmup,
  onOpenMicHelp,
}) => {
  const miniRef = useRef<HTMLCanvasElement | null>(null);
  const fullMapRef = useRef<HTMLCanvasElement | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [emoteOpen, setEmoteOpen] = useState(false);
  const [coachDismissed, setCoachDismissed] = useState(() => {
    try {
      return window.localStorage.getItem('agni_coach_seen') === '1';
    } catch {
      return false;
    }
  });

  const dismissCoach = () => {
    setCoachDismissed(true);
    try {
      window.localStorage.setItem('agni_coach_seen', '1');
    } catch {
      // Ignore storage failure
    }
  };

  useEffect(() => {
    onMinimapReady(miniRef.current);
    return () => onMinimapReady(null);
  }, [onMinimapReady]);

  useEffect(() => {
    if (mapOpen) {
      onFullMapReady(fullMapRef.current);
      return () => onFullMapReady(null);
    }
    onFullMapReady(null);
  }, [mapOpen, onFullMapReady]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyM' && (snap.phase === 'playing' || snap.phase === 'plane' || snap.phase === 'skydive')) {
        setMapOpen((prev) => !prev);
      }
      if (e.code === 'KeyV' && snap.phase === 'playing' && snap.nearbyVendingName) {
        onOpenVending();
      }
      if (e.code === 'Escape') {
        setMapOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [snap.phase, snap.nearbyVendingName, onOpenVending]);

  const activeSlot = snap.slots[snap.activeSlot];
  const activeChar = CHARACTERS.find((c) => c.id === snap.activeCharacter) ?? CHARACTERS[0];
  const inCombat = snap.phase === 'playing' || snap.phase === 'warmup';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {/* Damaged Flash Red Edge */}
      {snap.damagedFlash > 0.02 && (
        <div
          className="fixed inset-0"
          style={{ boxShadow: `inset 0 0 90px rgba(239,68,68,${snap.damagedFlash * 0.72})` }}
        />
      )}

      {/* Outside Zone Vignette */}
      {!snap.inZone && snap.phase === 'playing' && (
        <div className="fixed inset-0" style={{ boxShadow: 'inset 0 0 80px rgba(14,165,233,0.65)' }} />
      )}

      {/* Spectating Overlay Bar */}
      {snap.phase === 'spectating' && (
        <div className="pointer-events-auto absolute left-1/2 top-4 flex -translate-x-1/2 items-center gap-3 rounded-2xl border-2 border-[#facc15] bg-[#0f172a]/92 px-4 py-2 text-white">
          <Eye className="h-4 w-4 text-[#a855f7]" />
          <span className="font-display text-sm font-bold">SPECTATING: {snap.spectatingName}</span>
          <button
            type="button"
            onClick={onStopSpectating}
            className="flex cursor-pointer items-center gap-1 rounded-lg bg-[#ef4444] px-2.5 py-1 text-xs font-black"
          >
            <X className="h-3.5 w-3.5" /> Exit
          </button>
        </div>
      )}

      {/* Damage Popups */}
      {snap.damagePopups.map((d) => (
        <div
          key={d.id}
          className="dmg-float font-display absolute font-black"
          style={{
            left: `${d.x}%`,
            top: `${d.y}%`,
            color: d.color,
            fontSize: d.headshot ? '22px' : '16px',
            textShadow: '0 2px 0 rgba(15,23,42,0.9)',
          }}
        >
          {d.text}
        </div>
      ))}

      {/* 10s Pre-Match Warmup Fight Overlay */}
      {snap.phase === 'warmup' && (
        <div className="pointer-events-auto absolute left-1/2 top-2.5 z-20 flex -translate-x-1/2 items-center gap-2.5 rounded-2xl border-2 border-[#facc15] bg-[#0f172a]/92 px-3.5 py-1.5 text-white shadow-xl">
          <div className="leading-none">
            <div className="font-display text-xs font-black tracking-wider text-[#facc15] sm:text-sm">
              WARMUP FIGHT · <span className="tabular-nums text-[#38bdf8]">{snap.warmupTimer}s</span>
            </div>
            <div className="text-[9px] font-bold text-white/75">Try MP5, M1887, Stairs, Houses &amp; Gloo Wall!</div>
          </div>
          {onSkipWarmup && (
            <button
              type="button"
              onClick={onSkipWarmup}
              className="font-display cursor-pointer rounded-xl border-2 border-[#182230] bg-[#ff6b2b] px-2.5 py-1 text-[10px] font-black text-white shadow-sm active:scale-95"
            >
              SKIP → PLANE
            </button>
          )}
        </div>
      )}

      {/* Crosshair + Hitmarker */}
      {inCombat && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className={`relative h-7 w-7 ${snap.ads ? 'scale-75' : 'scale-100'}`}>
            <span className="absolute left-1/2 top-0 h-2 w-[2px] -translate-x-1/2 bg-white shadow-[0_0_3px_#000]" />
            <span className="absolute bottom-0 left-1/2 h-2 w-[2px] -translate-x-1/2 bg-white shadow-[0_0_3px_#000]" />
            <span className="absolute left-0 top-1/2 h-[2px] w-2 -translate-y-1/2 bg-white shadow-[0_0_3px_#000]" />
            <span className="absolute right-0 top-1/2 h-[2px] w-2 -translate-y-1/2 bg-white shadow-[0_0_3px_#000]" />
            <span className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#ffd166]" />

            {snap.hitMarker !== 'none' && (
              <svg className="absolute inset-0 h-full w-full" viewBox="0 0 28 28" fill="none">
                <path
                  d="M6 6L11 11M22 6L17 11M6 22L11 17M22 22L17 17"
                  stroke={snap.hitMarker === 'kill' ? '#ffd166' : snap.hitMarker === 'headshot' ? '#ef4444' : '#ffffff'}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
              </svg>
            )}
          </div>
        </div>
      )}

      {/* Top-Left: Tappable Minimap (opens Fullscreen Map!) + Region Name + Zone Timer */}
      <div className="pointer-events-auto absolute left-3 top-3 flex flex-col gap-1">
        <button
          type="button"
          onClick={() => setMapOpen(true)}
          className="group relative cursor-pointer overflow-hidden rounded-2xl border-2 border-[#182230] bg-[#0e7490] p-1 shadow-[0_4px_0_rgba(15,23,42,0.3)] transition-transform active:scale-95"
          title="Tap to open full map [M]"
        >
          <canvas ref={miniRef} width={160} height={160} className="ls-minimap block h-[92px] w-[92px] rounded-xl sm:h-[116px] sm:w-[116px]" />
          <span className="absolute bottom-2 right-2 flex items-center gap-0.5 rounded bg-[#0f172a]/80 px-1 py-0.5 text-[8px] font-black text-[#facc15]">
            <Maximize2 className="h-2.5 w-2.5" /> MAP
          </span>
        </button>
        <div className="rounded-lg border border-[#182230] bg-[#0f172a]/90 px-2 py-0.5 text-center text-[9px] font-black tracking-wider text-[#facc15] uppercase">
          {snap.regionName}
        </div>
        <div className="flex items-center justify-between rounded-xl border-2 border-[#182230] bg-[#0f172a]/85 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
          <span className={snap.zoneShrinking ? 'text-[#38bdf8]' : 'text-[#facc15]'}>
            {snap.zoneShrinking ? 'ZONE' : `Z${snap.zoneStage}`}
          </span>
          <span className="tabular-nums">{snap.zoneTimer}s</span>
        </div>

        {/* Offline AI Teammate Status Card */}
        {snap.allyName && (inCombat || snap.phase === 'skydive') && (
          <div className="flex flex-col gap-0.5 rounded-xl border-2 border-[#22c55e]/80 bg-[#0f172a]/90 px-2 py-1 text-white shadow">
            <div className="flex items-center justify-between gap-2 text-[9px] font-black leading-none">
              <span className="text-[#4ade80]">★ {snap.allyName}</span>
              <span className="rounded bg-[#14532d] px-1 py-0.5 text-[7px] text-[#bbf7d0] uppercase">
                {!snap.allyAlive
                  ? 'OUT'
                  : snap.allyStatus === 'reviving'
                  ? 'REVIVE!'
                  : snap.allyStatus === 'rescue'
                  ? 'GLOO!'
                  : snap.allyStatus === 'combat'
                  ? 'FIGHT'
                  : 'ALLY'}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className={`h-full transition-all ${snap.allyAlive ? 'bg-[#22c55e]' : 'bg-[#ef4444]'}`}
                style={{ width: `${snap.allyAlive ? Math.round((snap.allyHp / Math.max(1, snap.allyMaxHp)) * 100) : 0}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Interactive Fullscreen Tactical Map Overlay */}
      {mapOpen && (
        <div
          className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#0f172a]/82 p-3"
          onClick={() => setMapOpen(false)}
        >
          <div
            className="modal-pop flex max-h-[94vh] flex-col items-center gap-2 rounded-3xl border-[3px] border-[#facc15] bg-[#0f172a] p-3 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex w-full items-center justify-between px-1">
              <div className="font-display text-sm font-bold text-[#facc15] sm:text-base">
                {snap.mapVariant === 'india'
                  ? 'INDIA 28 STATES & FAMOUS LANDMARKS'
                  : 'ISLAND TACTICAL MAP'}
                <span className="ml-2 text-xs text-[#38bdf8]">· {snap.regionName}</span>
              </div>
              <button
                type="button"
                onClick={() => setMapOpen(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-white/15 hover:bg-white/25"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <canvas
              ref={fullMapRef}
              width={520}
              height={520}
              className="h-[72vmin] w-[72vmin] max-h-[480px] max-w-[480px] rounded-2xl border-2 border-[#38bdf8] bg-[#0e7490]"
            />
            <div className="flex flex-wrap items-center justify-center gap-3 text-[10px] font-bold text-white/80">
              <span className="text-[#facc15]">● Landmark / Player</span>
              <span className="text-[#38bdf8]">■ VM Vending Machine</span>
              <span className="text-[#7dd3fc]">● Mumbai Tower</span>
              <span className="text-[#0ea5e9]">○ Storm Zone</span>
              <span className="text-white">┄ Safe Zone</span>
              <span>[Tap / M to Close]</span>
            </div>
          </div>
        </div>
      )}

      {/* BGMI / Free Fire MAX Slanted Metallic Hero Kill Banner */}
      {snap.heroBanner && (
        <div
          key={snap.heroBanner.id}
          className={`hero-banner pointer-events-none absolute left-1/2 z-20 overflow-hidden rounded-xl border-2 px-5 py-1.5 shadow-2xl ${
            snap.phase === 'warmup' ? 'top-20' : 'top-10 sm:top-12'
          } ${
            snap.heroBanner.kind === 'booyah'
              ? 'border-[#fde047] bg-gradient-to-r from-[#78350f] via-[#f59e0b] to-[#78350f] text-[#fffbeb]'
              : snap.heroBanner.kind === 'headshot'
              ? 'border-[#facc15] bg-gradient-to-r from-[#7f1d1d] via-[#dc2626] to-[#450a0a] text-white'
              : snap.heroBanner.kind === 'streak'
              ? 'border-[#fde047] bg-gradient-to-r from-[#450a0a] via-[#ea580c] to-[#7c2d12] text-white'
              : snap.heroBanner.kind === 'ally'
              ? 'border-[#4ade80] bg-gradient-to-r from-[#052e16] via-[#15803d] to-[#052e16] text-white'
              : 'border-[#f97316] bg-gradient-to-r from-[#0f172a] via-[#991b1b] to-[#0f172a] text-white'
          }`}
        >
          <div className="hero-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/35 to-transparent" />
          <div className="relative flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/30 bg-black/35">
              {snap.heroBanner.kind === 'booyah' ? (
                <Crown className="h-5 w-5 text-[#fde047]" />
              ) : snap.heroBanner.kind === 'headshot' ? (
                <Crosshair className="h-5 w-5 text-[#fde047]" />
              ) : snap.heroBanner.kind === 'streak' ? (
                <Flame className="h-5 w-5 text-[#fde047]" />
              ) : snap.heroBanner.kind === 'ally' ? (
                <Users className="h-5 w-5 text-[#86efac]" />
              ) : (
                <Skull className="h-5 w-5 text-[#fca5a5]" />
              )}
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-base font-black tracking-wider drop-shadow-[0_2px_0_rgba(0,0,0,0.65)] sm:text-lg">
                  {snap.heroBanner.title}
                </span>
                {snap.heroBanner.streak > 1 && (
                  <span className="rounded bg-[#facc15] px-1.5 py-0.5 text-[9px] font-black text-[#0f172a]">
                    {snap.heroBanner.streak}×
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-[9px] font-extrabold tracking-wide text-white/90">
                <span className="text-[#fde047]">{snap.heroBanner.killer}</span>
                <span className="rounded bg-black/45 px-1 py-0.5 text-[8px] text-white/80">{snap.heroBanner.weapon}</span>
                <span>{snap.heroBanner.victim}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Top-Center: Compact Banner Toast */}
      {snap.bannerText && !snap.heroBanner && (
        <div
          key={snap.bannerText}
          className="banner-toast font-display absolute left-1/2 top-14 rounded-2xl border-2 border-[#182230] bg-[#ffd166] px-4 py-1 text-sm font-bold tracking-wide text-[#0f172a] shadow-[0_4px_0_rgba(15,23,42,0.28)] sm:text-base"
        >
          {snap.bannerText}
        </div>
      )}

      {/* Top-Right: Alive, Kills, Audio & Pause */}
      <div className="pointer-events-auto absolute right-3 top-3 flex flex-col items-end gap-1.5">
        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1 rounded-xl border-2 border-[#182230] bg-[#0f172a]/90 px-2 py-1.5 text-[#facc15]" title="FF Tokens">
            <Coins className="h-3.5 w-3.5" />
            <span className="font-display tabular-nums text-xs leading-none font-bold">{snap.ffTokens}</span>
          </div>
          <div className="flex items-center gap-1 rounded-xl border-2 border-[#182230] bg-[#0f172a]/90 px-2.5 py-1.5 text-white">
            <Users className="h-4 w-4 text-[#facc15]" />
            <span className="font-display tabular-nums text-base leading-none font-bold">{snap.aliveCount}</span>
          </div>
          <div className="flex items-center gap-1 rounded-xl border-2 border-[#182230] bg-[#0f172a]/90 px-2.5 py-1.5 text-white">
            <Skull className="h-4 w-4 text-[#ff6b2b]" />
            <span className="font-display tabular-nums text-base leading-none font-bold">{snap.kills}</span>
          </div>
          {voiceStatus && onToggleMic && (
            <button
              type="button"
              onClick={onToggleMic}
              title={voiceStatus.micActive ? (voiceStatus.micMuted ? 'Unmute Mic' : 'Mute Mic') : 'Start Real Voice Chat (MIC)'}
              className={`flex h-9 items-center gap-1 cursor-pointer rounded-xl border-2 border-[#182230] px-2 text-[10px] font-black shadow-sm ${
                voiceStatus.micActive && !voiceStatus.micMuted
                  ? voiceStatus.localSpeaking
                    ? 'bg-[#22c55e] text-[#0f172a] ring-2 ring-[#fef08a]'
                    : 'bg-[#16a34a] text-white'
                  : 'bg-[#0f172a]/90 text-white/85'
              }`}
            >
              {voiceStatus.micActive && !voiceStatus.micMuted ? (
                <Mic className="h-3.5 w-3.5" />
              ) : (
                <MicOff className="h-3.5 w-3.5 text-[#fca5a5]" />
              )}
              <span className="hidden sm:inline">MIC</span>
            </button>
          )}
          {voiceStatus && voiceStatus.micActive && onToggleSpeaker && (
            <button
              type="button"
              onClick={onToggleSpeaker}
              title={voiceStatus.speakerMuted ? 'Unmute Squad Audio' : 'Mute Squad Audio'}
              className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border-2 border-[#182230] ${
                voiceStatus.speakerMuted ? 'bg-[#ef4444] text-white' : 'bg-[#0284c7] text-white'
              }`}
            >
              {voiceStatus.speakerMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenGuide}
            title="Controls Guide (Kaise Khelein?)"
            className="flex h-9 items-center gap-1 cursor-pointer rounded-xl border-2 border-[#182230] bg-[#facc15] px-2 text-[10px] font-black text-[#0f172a]"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">GUIDE</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            title="Game SFX Mute/Unmute"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border-2 border-[#182230] bg-[#fffaf0]/95 text-[#0f172a]"
          >
            {snap.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onTogglePause}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border-2 border-[#182230] bg-[#fffaf0]/95 text-[#0f172a]"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>

        {/* Real speaking badge only when someone is actually speaking */}
        {voiceStatus && (voiceStatus.localSpeaking || voiceStatus.speakingUserIds.length > 0) && (
          <div className="rounded-lg border border-[#4ade80] bg-[#14532d]/90 px-2 py-0.5 text-[9px] font-black text-[#86efac]">
            ● VOICE LIVE ({voiceStatus.speakingUserIds.length + (voiceStatus.localSpeaking ? 1 : 0)} speaking)
          </div>
        )}

        {/* Helpful Mic Permission Hint when Online and mic is not enabled yet */}
        {snap.mode === 'online' && voiceStatus && !voiceStatus.micActive && onOpenMicHelp && (
          <button
            type="button"
            onClick={onOpenMicHelp}
            className="cursor-pointer rounded-lg border border-[#4ade80]/70 bg-[#14532d]/88 px-2 py-0.5 text-[9px] font-black text-[#bbf7d0] hover:bg-[#166534]"
          >
            Mic Allow Kaise Karein?
          </button>
        )}

        <div className="flex flex-col items-end gap-1">
          {snap.killFeed.map((kf) => (
            <div key={kf.id} className="rounded-lg border border-white/20 bg-[#0f172a]/75 px-2.5 py-0.5 text-[10px] font-bold text-white">
              <span className={kf.isPlayerKiller ? 'text-[#facc15]' : 'text-[#7dd3fc]'}>{kf.killer}</span>
              <span className="mx-1 text-[#94a3b8]">[{kf.weapon}]</span>
              <span className={kf.isPlayerVictim ? 'text-[#ef4444]' : 'text-[#fca5a5]'}>{kf.victim}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Plane Jump CTA */}
      {snap.phase === 'plane' && (
        <div className="ls-plane-cta pointer-events-auto absolute bottom-14 left-1/2 -translate-x-1/2">
          <button
            type="button"
            onClick={onJumpPlane}
            className="font-display cursor-pointer rounded-2xl border-[3px] border-[#182230] bg-[#ff6b2b] px-9 py-3 text-2xl font-bold tracking-wider text-white shadow-[0_6px_0_rgba(15,23,42,0.38)]"
          >
            JUMP! [F]
          </button>
        </div>
      )}

      {/* Skydive Altitude */}
      {snap.phase === 'skydive' && (
        <div className="absolute left-1/2 top-28 -translate-x-1/2 rounded-xl border-2 border-[#182230] bg-[#0f172a]/85 px-4 py-1 text-center text-white">
          <span className="font-display tabular-nums text-lg font-bold text-[#ffd166]">{snap.altitude}m</span>
          <span className="ml-2 text-xs font-bold uppercase text-white/80">
            {snap.parachuteOpen ? 'Gliding' : 'Freefall [Space]'}
          </span>
        </div>
      )}

      {/* Bottom-Center: Armor, HP, Guns, Medkit, Gloo Wall [G], Active Skill [E], SHOP [V], REVIVE! */}
      {inCombat && (
        <div className="pointer-events-auto absolute bottom-3 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5">
          {/* Dismissible First-Match Coach Tip */}
          {!coachDismissed && !snap.downed && (
            <div className="flex items-center gap-2 rounded-xl border border-[#facc15]/80 bg-[#0f172a]/90 px-2.5 py-1 text-[9px] font-bold text-white shadow-lg">
              <span>
                <strong className="text-[#fb923c]">FIRE</strong>=Goli · <strong className="text-[#38bdf8]">GLOO WALL</strong>=Shield · <strong className="text-[#fde047]">Yellow Box</strong>=AMMO
              </span>
              <button
                type="button"
                onClick={dismissCoach}
                className="cursor-pointer rounded bg-[#facc15] px-1.5 py-0.5 text-[8px] font-black text-[#0f172a]"
              >
                OK
              </button>
            </div>
          )}

          {/* Low / No Ammo Alert */}
          {!snap.downed && activeSlot && activeSlot.reserve === 0 && activeSlot.mag <= 4 && (
            <div className="animate-pulse rounded-xl border border-[#fde047] bg-[#991b1b]/92 px-3 py-0.5 text-[10px] font-black text-[#fef08a]">
              {activeSlot.mag === 0 ? 'NO AMMO! Yellow AMMO Box ya SHOP jao!' : 'LOW AMMO! Yellow Box se reload karo!'}
            </div>
          )}

          {snap.downed && (
            <div className="flex flex-col items-center gap-1 rounded-2xl border-2 border-[#fef08a] bg-[#dc2626]/95 px-4 py-1.5 text-center text-xs font-black text-white shadow-lg">
              <span>
                {snap.allyStatus === 'reviving'
                  ? `${snap.allyName || 'ALLY'} REVIVING... ${Math.round(snap.allyReviveProgress * 100)}%`
                  : snap.allyAlive && snap.allyName
                  ? `KNOCKED · ${snap.downedTimer}s · ${snap.allyName} GLOO LAGAKE AA RAHA HAI!`
                  : `KNOCKED! · ${snap.downedTimer}s · WAIT FOR SQUAD REVIVE`}
              </span>
              {snap.allyReviveProgress > 0 && (
                <div className="h-2 w-44 overflow-hidden rounded-full border border-white/40 bg-black/40">
                  <div
                    className="h-full bg-[#4ade80] transition-all"
                    style={{ width: `${Math.round(snap.allyReviveProgress * 100)}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {!snap.downed && snap.nearbyReviveName && (
            <button
              type="button"
              onClick={onRevive}
              className="font-display cursor-pointer rounded-2xl border-2 border-[#182230] bg-[#22c55e] px-4 py-1.5 text-xs font-black text-[#0f172a] shadow-lg"
            >
              + REVIVE {snap.nearbyReviveName}
            </button>
          )}

          {!snap.downed && snap.nearbyVendingName && !snap.isTouchDevice && (
            <button
              type="button"
              onClick={onOpenVending}
              className="font-display flex cursor-pointer items-center gap-1.5 rounded-2xl border-2 border-[#182230] bg-[#38bdf8] px-4 py-1.5 text-xs font-black text-[#0f172a] shadow-lg"
            >
              <ShoppingBag className="h-4 w-4" /> SHOP [V] · {snap.nearbyVendingName}
            </button>
          )}

          {snap.reloadingProgress > 0 && (
            <div className="flex items-center gap-2 rounded-full border border-[#182230] bg-[#0f172a]/90 px-3 py-0.5 text-[10px] font-bold text-white">
              <span>RELOADING</span>
              <div className="h-1.5 w-16 overflow-hidden rounded-full bg-white/20">
                <div className="h-full bg-[#facc15]" style={{ width: `${Math.round(snap.reloadingProgress * 100)}%` }} />
              </div>
            </div>
          )}

          {snap.healingProgress > 0 && (
            <div className="flex items-center gap-2 rounded-full border border-[#182230] bg-[#14532d]/90 px-3 py-0.5 text-[10px] font-bold text-[#86efac]">
              <span>HEALING</span>
              <div className="h-1.5 w-16 overflow-hidden rounded-full bg-white/20">
                <div className="h-full bg-[#4ade80]" style={{ width: `${Math.round(snap.healingProgress * 100)}%` }} />
              </div>
            </div>
          )}

          <div className="ls-hp-bar flex w-[220px] flex-col gap-1 sm:w-[270px]">
            <div className="flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-[#38bdf8]" />
              <div className="h-2 flex-1 overflow-hidden rounded-full border border-[#182230] bg-[#0f172a]/80">
                <div className="h-full bg-[#38bdf8]" style={{ width: `${Math.round((snap.armor / snap.maxArmor) * 100)}%` }} />
              </div>
              <span className="tabular-nums text-[9px] font-black text-[#7dd3fc]">V{snap.vestLevel} H{snap.helmetLevel}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Heart className="h-3.5 w-3.5 fill-[#ef4444] text-[#ef4444]" />
              <div className="h-3 flex-1 overflow-hidden rounded-full border border-[#182230] bg-[#0f172a]/80">
                <div className={`h-full ${snap.hp < 35 ? 'bg-[#ef4444]' : 'bg-[#22c55e]'}`} style={{ width: `${Math.round((snap.hp / snap.maxHp) * 100)}%` }} />
              </div>
              <span className="tabular-nums w-7 text-right text-[11px] font-black text-white">{snap.hp}</span>
            </div>
          </div>

          {!snap.isTouchDevice && (
            <div className="flex items-center gap-1.5">
            {snap.slots.map((slot, i) => {
              const def = slot ? WEAPONS[slot.id] : null;
              const isActive = i === snap.activeSlot;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => onSelectSlot(i)}
                  className={`flex h-12 min-w-[82px] cursor-pointer flex-col items-start justify-between rounded-xl border-2 px-2 py-1 text-left ${
                    isActive ? 'border-[#ffd166] bg-[#0f172a]/95 text-white -translate-y-0.5' : 'border-[#182230] bg-[#0f172a]/70 text-white/75'
                  }`}
                >
                  <div className="flex w-full items-center justify-between text-[10px] font-black">
                    <span className="max-w-[66px] truncate" style={{ color: def?.color ?? '#64748b' }}>
                      {slot ? (slot.displayName || def?.shortName || 'GUN') : 'EMPTY'}
                    </span>
                    <span className="text-white/50">{i + 1}</span>
                  </div>
                  <div className="font-display tabular-nums text-xs font-bold">
                    {slot ? `${slot.mag}/${slot.reserve}` : '—'}
                  </div>
                </button>
              );
            })}

            <button
              type="button"
              onClick={onHeal}
              disabled={snap.medkits <= 0}
              className="flex h-12 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-[#182230] bg-[#16a34a]/90 px-2.5 text-white disabled:opacity-40"
            >
              <Heart className="h-3.5 w-3.5 fill-current" />
              <span className="text-[10px] font-black">{snap.medkits} [H]</span>
            </button>

            <button
              type="button"
              onPointerDown={onGlooWall}
              disabled={!snap.unlimitedGloo && snap.glooWalls <= 0}
              className="flex h-12 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-[#e0f2fe] bg-[#0284c7] px-2.5 text-white disabled:opacity-40"
            >
              <Shield className="h-3.5 w-3.5" />
              <span className="text-[9px] font-black">GLOO {snap.unlimitedGloo ? '∞' : snap.glooWalls} [G]</span>
            </button>

            <button
              type="button"
              onClick={onActiveSkill}
              disabled={snap.skillCooldown > 0}
              className={`flex h-12 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-[#182230] px-2.5 text-[#0f172a] disabled:opacity-55 ${
                snap.skillActiveTimer > 0 ? 'bg-[#22c55e]' : 'bg-[#facc15]'
              }`}
              title={activeChar.skillName}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="text-[10px] font-black">
                {snap.skillCooldown > 0 ? `${Math.ceil(snap.skillCooldown)}s` : 'SKILL [E]'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setEmoteOpen((p) => !p)}
              className="flex h-12 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-[#182230] bg-[#a855f7] px-2.5 text-white"
              title="Emotes [B]"
            >
              <Smile className="h-3.5 w-3.5" />
              <span className="text-[9px] font-black">EMOTE [B]</span>
            </button>
            </div>
          )}

          {emoteOpen && !snap.isTouchDevice && (
            <div className="mb-1 flex items-center gap-1 rounded-2xl border-2 border-[#facc15] bg-[#0f172a]/92 px-2 py-1.5 shadow-xl">
              {EMOTES.map((em) => (
                <button
                  key={em.id}
                  type="button"
                  onClick={() => {
                    onEmote(em.id);
                    setEmoteOpen(false);
                  }}
                  className="flex cursor-pointer flex-col items-center rounded-lg bg-white/10 px-2 py-1 text-white hover:bg-white/20"
                >
                  <span className="text-base leading-none">{em.emoji}</span>
                  <span className="text-[8px] font-black">{em.shortLabel}</span>
                </button>
              ))}
            </div>
          )}

          {snap.isTouchDevice && (
            <div className="flex items-center gap-1">
              {snap.slots.map((slot, i) => {
                const def = slot ? WEAPONS[slot.id] : null;
                const isActive = i === snap.activeSlot;
                return (
                  <button
                    key={i}
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      if (slot) onSelectSlot(i);
                    }}
                    className={`font-display flex min-w-[64px] flex-col items-start rounded-xl border-2 px-2 py-0.5 text-left active:scale-95 ${
                      isActive
                        ? 'border-[#facc15] bg-[#0f172a]/95 text-white'
                        : 'border-[#182230] bg-[#0f172a]/72 text-white/70'
                    }`}
                  >
                    <span className="max-w-[56px] truncate text-[8px] font-black" style={{ color: def?.color ?? '#64748b' }}>
                      {i + 1}: {slot ? (slot.displayName || def?.shortName || 'GUN') : 'EMPTY'}
                    </span>
                    <span className="tabular-nums text-[9px] font-bold leading-tight">
                      {slot ? `${slot.mag}/${slot.reserve}` : '—'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {inCombat && !snap.isTouchDevice && (
        <div className="absolute bottom-3 left-3 text-[10px] font-bold tracking-wide text-white/85 drop-shadow-[0_1px_1px_rgba(0,0,0,0.85)]">
          WASD Move · Shift Run · Space Jump · C Crouch · G Gloo Wall · V Shop · B Emote · M Map · E Skill · R Reload · H Medkit
        </div>
      )}
    </div>
  );
};
