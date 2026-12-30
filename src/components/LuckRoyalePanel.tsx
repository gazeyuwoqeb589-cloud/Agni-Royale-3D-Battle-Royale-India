import React, { useMemo, useState } from 'react';
import { type User } from 'firebase/auth';
import { Check, Crown, Gem, RotateCcw, Sparkles } from 'lucide-react';
import {
  LUCK_ROYALE_COSTS,
  LUCK_ROYALE_POOL,
  type LuckRoyaleItem,
  type Rarity,
} from '../game/types';

interface LuckRoyalePanelProps {
  user: User | null;
  diamonds: number;
  spinCount: number;
  claimedIds: string[];
  onSpinCommit: (item: LuckRoyaleItem, cost: number) => Promise<void>;
  onResetPool: () => Promise<void>;
  onNeedDiamonds: () => void;
  onSignIn: () => Promise<void>;
}

const RARITY_BADGE: Record<Rarity, string> = {
  common: 'bg-[#475569] text-white',
  rare: 'bg-[#0284c7] text-white',
  epic: 'bg-[#9333ea] text-white',
  legendary: 'bg-[#d97706] text-white',
  mythic: 'bg-[#dc2626] text-[#fef08a]',
};

export const LuckRoyalePanel: React.FC<LuckRoyalePanelProps> = ({
  user,
  diamonds,
  spinCount,
  claimedIds,
  onSpinCommit,
  onResetPool,
  onNeedDiamonds,
  onSignIn,
}) => {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [wonItem, setWonItem] = useState<LuckRoyaleItem | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const remaining = useMemo(
    () => LUCK_ROYALE_POOL.filter((item) => !claimedIds.includes(item.id)),
    [claimedIds]
  );

  const allClaimed = remaining.length === 0;
  const costIndex = Math.min(LUCK_ROYALE_COSTS.length - 1, Math.max(0, claimedIds.length));
  const currentCost = LUCK_ROYALE_COSTS[costIndex];

  const sliceAngle = 360 / LUCK_ROYALE_POOL.length;
  const wheelGradient = useMemo(() => {
    const stops = LUCK_ROYALE_POOL.map((item, i) => {
      const a0 = i * sliceAngle;
      const a1 = (i + 1) * sliceAngle;
      const col = claimedIds.includes(item.id) ? '#1e293b' : item.colorHex;
      return `${col} ${a0}deg ${a1}deg`;
    });
    return `conic-gradient(${stops.join(', ')})`;
  }, [claimedIds, sliceAngle]);

  const handleSpin = async () => {
    if (spinning) return;
    setStatusMsg(null);
    setWonItem(null);

    if (!user) {
      setStatusMsg('Spin karne ke liye pehle Google se Sign In karein.');
      await onSignIn();
      return;
    }

    if (allClaimed) {
      await onResetPool();
      return;
    }

    if (diamonds < currentCost) {
      setStatusMsg(`Is spin ke liye ${currentCost} Diamonds chahiye — Top-Up karein!`);
      onNeedDiamonds();
      return;
    }

    // Weighted pick from remaining unclaimed prizes (guarantees grand prizes!)
    const totalWeight = remaining.reduce((sum, item) => sum + item.weight, 0);
    let roll = Math.random() * totalWeight;
    let picked = remaining[remaining.length - 1];
    for (const item of remaining) {
      roll -= item.weight;
      if (roll <= 0) {
        picked = item;
        break;
      }
    }

    const pickedIdx = LUCK_ROYALE_POOL.findIndex((i) => i.id === picked.id);
    const targetSliceCenter = pickedIdx * sliceAngle + sliceAngle / 2;
    const baseNext = Math.ceil(rotation / 360) * 360 + 360 * 5;
    const finalAngle = baseNext + (360 - targetSliceCenter);

    setSpinning(true);
    setRotation(finalAngle);

    window.setTimeout(async () => {
      try {
        await onSpinCommit(picked, currentCost);
        setWonItem(picked);
      } catch (err) {
        setStatusMsg(err instanceof Error ? err.message : 'Spin save nahi ho paya — dubara try karein.');
      } finally {
        setSpinning(false);
      }
    }, 3900);
  };

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-[265px_1fr]">
      {/* Spinning Wheel Column */}
      <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-[#182230] bg-gradient-to-b from-[#0f172a] via-[#1e1b4b] to-[#0f172a] p-4 text-white">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-black tracking-widest text-[#facc15] uppercase">
          <Crown className="h-4 w-4" />
          Luck Royale · Spin #{spinCount + 1}
        </div>

        {/* Wheel + Pointer */}
        <div className="relative h-[216px] w-[216px]">
          {/* Top Golden Pointer */}
          <div
            className="absolute -top-2.5 left-1/2 z-20 -translate-x-1/2"
            style={{
              width: 0,
              height: 0,
              borderLeft: '11px solid transparent',
              borderRight: '11px solid transparent',
              borderTop: '20px solid #facc15',
              filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.6))',
            }}
          />

          {/* Rotating Wheel Disc */}
          <div
            className="relative h-full w-full rounded-full border-[5px] border-[#facc15] shadow-[0_0_24px_rgba(250,204,21,0.45)]"
            style={{
              background: wheelGradient,
              transform: `rotate(${rotation}deg)`,
              transition: spinning ? 'transform 3.85s cubic-bezier(0.14, 0.85, 0.14, 1)' : 'none',
            }}
          >
            {LUCK_ROYALE_POOL.map((item, idx) => {
              const angle = idx * sliceAngle + sliceAngle / 2;
              const isClaimed = claimedIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  className="pointer-events-none absolute left-1/2 top-1/2 origin-left"
                  style={{
                    transform: `rotate(${angle - 90}deg) translate(28px, -50%)`,
                    width: '74px',
                  }}
                >
                  <span
                    className={`block truncate text-right text-[9px] font-black drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] ${
                      isClaimed ? 'text-white/35 line-through' : item.isGrandPrize ? 'text-[#fef08a]' : 'text-white'
                    }`}
                  >
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Center Spin Button */}
          <button
            type="button"
            disabled={spinning}
            onClick={() => void handleSpin()}
            className="font-display absolute left-1/2 top-1/2 z-10 flex h-[74px] w-[74px] -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center justify-center rounded-full border-[3px] border-[#182230] bg-gradient-to-b from-[#fef08a] to-[#f59e0b] text-[#0f172a] shadow-[0_4px_0_rgba(0,0,0,0.45)] transition-transform hover:scale-105 active:scale-95 disabled:opacity-75"
          >
            {allClaimed ? (
              <>
                <RotateCcw className="h-5 w-5" />
                <span className="text-[10px] font-black">RESET</span>
              </>
            ) : (
              <>
                <span className="text-[10px] leading-none font-black">
                  {spinning ? '...' : 'SPIN'}
                </span>
                <span className="mt-0.5 flex items-center gap-0.5 text-sm leading-none font-black">
                  <Gem className="h-3 w-3 text-[#0284c7]" />
                  {currentCost}
                </span>
              </>
            )}
          </button>
        </div>

        {/* Escalating Cost Track: 9 -> 19 -> 29 -> 49 -> ... */}
        <div className="mt-3 flex flex-wrap justify-center gap-1">
          {LUCK_ROYALE_COSTS.map((c, i) => {
            const done = i < claimedIds.length;
            const current = i === claimedIds.length && !allClaimed;
            return (
              <span
                key={c}
                className={`rounded-md px-1.5 py-0.5 text-[9px] font-black ${
                  done
                    ? 'bg-white/15 text-white/40 line-through'
                    : current
                    ? 'bg-[#facc15] text-[#0f172a]'
                    : 'bg-white/10 text-white/75'
                }`}
              >
                {c}💎
              </span>
            );
          })}
        </div>
      </div>

      {/* Prize Pool + Win Reveal Column */}
      <div className="flex flex-col justify-between gap-2.5">
        {wonItem && (
          <div className="modal-pop flex items-center justify-between gap-2 rounded-2xl border-2 border-[#facc15] bg-[#fef3c7] px-3 py-2 text-[#78350f]">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#d97706]" />
              <div>
                <div className="text-[10px] font-black uppercase">Congratulations!</div>
                <div className="font-display text-sm font-bold">{wonItem.label} Unlocked!</div>
              </div>
            </div>
            <span className={`rounded-full px-2 py-0.5 text-[9px] font-black uppercase ${RARITY_BADGE[wonItem.rarity]}`}>
              {wonItem.rarity}
            </span>
          </div>
        )}

        {statusMsg && (
          <div className="rounded-xl bg-[#fee2e2] px-3 py-1.5 text-xs font-bold text-[#991b1b]">
            {statusMsg}
          </div>
        )}

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-black tracking-wider text-[#334155] uppercase">
              Prize Pool ({remaining.length} Left)
            </span>
            <span className="text-[10px] font-bold text-[#dc2626]">
              100% Unique Mythic Items · No Cheap Filler!
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {LUCK_ROYALE_POOL.map((item) => {
              const isClaimed = claimedIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-1.5 rounded-xl border-2 px-2.5 py-2 ${
                    isClaimed
                      ? 'border-[#cbd5e1] bg-[#f1f5f9] opacity-55'
                      : item.isGrandPrize
                      ? 'border-[#f59e0b] bg-[#fffbeb]'
                      : 'border-[#182230]/15 bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/30"
                        style={{ backgroundColor: item.colorHex }}
                      />
                      <span className="font-display truncate text-xs font-bold text-[#0f172a]">
                        {item.label}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-1">
                      <span className={`inline-block rounded px-1.5 py-0.5 text-[8px] font-black uppercase ${RARITY_BADGE[item.rarity]}`}>
                        {item.rarity}
                      </span>
                      <span className="inline-block rounded bg-[#e2e8f0] px-1.5 py-0.5 text-[8px] font-black text-[#334155] uppercase">
                        {item.kind === 'gunSkin'
                          ? 'Gun'
                          : item.kind === 'character'
                          ? 'Hero'
                          : item.kind === 'pet'
                          ? 'Pet'
                          : item.kind === 'skin'
                          ? 'Bundle'
                          : 'Coins'}
                      </span>
                    </div>
                  </div>
                  {isClaimed && <Check className="h-4 w-4 shrink-0 text-[#16a34a]" strokeWidth={3} />}
                </div>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          disabled={spinning}
          onClick={() => void handleSpin()}
          className="font-display flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-[#182230] bg-gradient-to-r from-[#ff6b2b] via-[#f59e0b] to-[#facc15] py-2.5 text-base font-bold text-[#0f172a] shadow-[0_4px_0_rgba(15,23,42,0.3)] active:translate-y-0.5 disabled:opacity-60"
        >
          {allClaimed ? (
            <>
              <RotateCcw className="h-4 w-4" /> Reset Prize Pool
            </>
          ) : (
            <>
              <Gem className="h-4 w-4 text-[#0284c7]" />
              {spinning ? 'Spinning...' : `Spin Now — ${currentCost} Diamonds`}
            </>
          )}
        </button>
      </div>
    </div>
  );
};
