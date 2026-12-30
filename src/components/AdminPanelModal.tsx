import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Clock,
  Crown,
  Gamepad2,
  Gem,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Upload,
  UserMinus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  type AdminWalletRow,
  type ActivityStatus,
  fetchServerAnalyticsSummary,
  type PlayerActivityRow,
  type ServerAnalyticsSummary,
} from '../lib/analyticsService';
import { getShortUid } from '../game/types';
import {
  adminApproveOrder,
  adminRejectOrder,
  DEFAULT_PAYMENT_SETTINGS,
  type DiamondOrderDoc,
  type PaymentSettingsDoc,
  savePaymentSettings,
} from '../lib/walletService';

interface AdminPanelModalProps {
  orders: DiamondOrderDoc[];
  paymentSettings: PaymentSettingsDoc | null;
  adminWallets?: AdminWalletRow[];
  adminActivities?: PlayerActivityRow[];
  onClose: () => void;
}

interface MergedPlayerRow {
  key: string;
  name: string;
  shortUid: string;
  isGuest: boolean;
  vipActive: boolean;
  status: ActivityStatus;
  isLive: boolean;
  isBounced: boolean;
  matchesPlayed: number;
  totalPlaySeconds: number;
  totalKills: number;
  wins: number;
  level: number;
  lastSeenMs: number;
}

const LIVE_WINDOW_MS = 90_000;

function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const remM = m % 60;
  return remM > 0 ? `${h}h ${remM}m` : `${h}h`;
}

function formatLastSeen(lastSeenMs: number, isLive: boolean, nowMs: number): string {
  if (isLive) return 'Live abhi';
  if (!lastSeenMs) return 'Pehle';
  const diffSec = Math.max(0, Math.floor((nowMs - lastSeenMs) / 1000));
  if (diffSec < 60) return `${diffSec}s pehle`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m pehle`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h pehle`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d pehle`;
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  orders,
  paymentSettings,
  adminWallets = [],
  adminActivities = [],
  onClose,
}) => {
  const [tab, setTab] = useState<'analytics' | 'orders' | 'qr'>('analytics');
  const [sortBy, setSortBy] = useState<'playtime' | 'matches' | 'wins'>('playtime');
  const [serverSummary, setServerSummary] = useState<ServerAnalyticsSummary | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [upiId, setUpiId] = useState(paymentSettings?.upiId || DEFAULT_PAYMENT_SETTINGS.upiId);
  const [upiName, setUpiName] = useState(paymentSettings?.upiName || DEFAULT_PAYMENT_SETTINGS.upiName);
  const [note, setNote] = useState(paymentSettings?.note || DEFAULT_PAYMENT_SETTINGS.note);
  const [qrDataUrl, setQrDataUrl] = useState(paymentSettings?.qrDataUrl || DEFAULT_PAYMENT_SETTINGS.qrDataUrl);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savingQr, setSavingQr] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (paymentSettings) {
      setUpiId(paymentSettings.upiId || DEFAULT_PAYMENT_SETTINGS.upiId);
      setUpiName(paymentSettings.upiName || DEFAULT_PAYMENT_SETTINGS.upiName);
      setNote(paymentSettings.note || DEFAULT_PAYMENT_SETTINGS.note);
      setQrDataUrl(paymentSettings.qrDataUrl || DEFAULT_PAYMENT_SETTINGS.qrDataUrl);
    }
  }, [paymentSettings]);

  const refreshServer = useCallback(async () => {
    setRefreshing(true);
    try {
      const next = await fetchServerAnalyticsSummary();
      if (next) setServerSummary(next);
      setNowMs(Date.now());
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void refreshServer();
    const iv = window.setInterval(() => {
      void refreshServer();
    }, 10000);
    return () => window.clearInterval(iv);
  }, [refreshServer]);

  const analytics = useMemo(() => {
    const map = new Map<string, MergedPlayerRow>();

    // 1. Seed all registered Google players from wallets (historical players included)
    adminWallets.forEach((w) => {
      const isLive = false;
      map.set(w.userId, {
        key: w.userId,
        name: w.displayName || 'Player',
        shortUid: getShortUid(w.userId),
        isGuest: false,
        vipActive: w.membershipActive,
        status: 'left',
        isLive,
        isBounced: w.wins === 0 && w.xp === 0,
        matchesPlayed: 0,
        totalPlaySeconds: 0,
        totalKills: w.bestKills,
        wins: w.wins,
        level: w.level,
        lastSeenMs: w.updatedAtMs,
      });
    });

    // 2. Overlay persistent Firestore activity telemetry for signed-in users
    adminActivities.forEach((a) => {
      const prev = map.get(a.userId);
      const isLive = a.status !== 'left' && nowMs - a.lastSeenMs <= LIVE_WINDOW_MS;
      const matches = Math.max(prev?.matchesPlayed ?? 0, a.matchesPlayed);
      const secs = Math.max(prev?.totalPlaySeconds ?? 0, a.totalPlaySeconds);
      const bounced = !isLive && matches === 0 && secs < 45 && (prev?.wins ?? 0) === 0;
      map.set(a.userId, {
        key: a.userId,
        name: a.displayName || prev?.name || 'Player',
        shortUid: a.shortUid || prev?.shortUid || getShortUid(a.userId),
        isGuest: false,
        vipActive: prev?.vipActive ?? false,
        status: isLive ? a.status : 'left',
        isLive,
        isBounced: bounced,
        matchesPlayed: matches,
        totalPlaySeconds: secs,
        totalKills: Math.max(prev?.totalKills ?? 0, a.totalKills),
        wins: prev?.wins ?? 0,
        level: prev?.level ?? 1,
        lastSeenMs: Math.max(prev?.lastSeenMs ?? 0, a.lastSeenMs),
      });
    });

    // 3. Overlay real-time server sessions (captures Guests & instant leave beacons!)
    (serverSummary?.sessions ?? []).forEach((s) => {
      const key = s.userId && !s.isGuest ? s.userId : s.sessionId;
      const prev = map.get(key);
      const lastSeen = Math.max(prev?.lastSeenMs ?? 0, s.lastSeenMs);
      const isServerLive = s.status !== 'left' && nowMs - s.lastSeenMs <= LIVE_WINDOW_MS;
      const status: ActivityStatus = isServerLive
        ? s.status
        : s.status === 'left'
        ? 'left'
        : prev?.isLive
        ? prev.status
        : 'left';
      const isLive = status !== 'left' && nowMs - lastSeen <= LIVE_WINDOW_MS;
      const matches = Math.max(prev?.matchesPlayed ?? 0, s.matchesPlayed);
      const secs = Math.max(prev?.totalPlaySeconds ?? 0, s.totalPlaySeconds);
      const bounced = !isLive && matches === 0 && secs < 45 && (prev?.wins ?? 0) === 0;
      map.set(key, {
        key,
        name: prev?.name || s.displayName || (s.isGuest ? 'Guest' : 'Player'),
        shortUid: prev?.shortUid || s.shortUid || (s.isGuest ? 'GUEST' : getShortUid(key)),
        isGuest: prev ? prev.isGuest : s.isGuest,
        vipActive: prev?.vipActive ?? false,
        status,
        isLive,
        isBounced: bounced,
        matchesPlayed: matches,
        totalPlaySeconds: secs,
        totalKills: Math.max(prev?.totalKills ?? 0, s.totalKills),
        wins: prev?.wins ?? 0,
        level: prev?.level ?? 1,
        lastSeenMs: lastSeen,
      });
    });

    const rows = Array.from(map.values());
    let liveActive = 0;
    let livePlaying = 0;
    let liveLobby = 0;
    let bouncedCount = 0;
    let signedInCount = 0;
    let guestCount = 0;

    rows.forEach((r) => {
      if (r.isGuest) guestCount++;
      else signedInCount++;
      if (r.isLive) {
        liveActive++;
        if (r.status === 'playing') livePlaying++;
        else liveLobby++;
      } else if (r.isBounced) {
        bouncedCount++;
      }
    });

    const sorted = [...rows].sort((a, b) => {
      if (sortBy === 'matches') {
        return b.matchesPlayed - a.matchesPlayed || b.totalPlaySeconds - a.totalPlaySeconds || b.lastSeenMs - a.lastSeenMs;
      }
      if (sortBy === 'wins') {
        return b.wins - a.wins || b.totalKills - a.totalKills || b.totalPlaySeconds - a.totalPlaySeconds;
      }
      return b.totalPlaySeconds - a.totalPlaySeconds || b.matchesPlayed - a.matchesPlayed || b.wins - a.wins;
    });

    return {
      liveActive,
      livePlaying,
      liveLobby,
      bouncedCount,
      signedInCount,
      guestCount,
      totalPlayers: rows.length,
      rows: sorted,
    };
  }, [adminWallets, adminActivities, serverSummary, sortBy, nowMs]);

  const pendingOrders = orders.filter((o) => o.status === 'pending');
  const doneOrders = orders.filter((o) => o.status !== 'pending');

  const handleQrFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 420;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setQrDataUrl(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveQr = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingQr(true);
    setMsg(null);
    try {
      await savePaymentSettings({ upiId, upiName, qrDataUrl, note });
      setMsg('QR & UPI details saved! Sabhi players ko naya QR dikhega.');
    } catch {
      setMsg('Save nahi hua — dubara try karein.');
    } finally {
      setSavingQr(false);
    }
  };

  const handleApprove = async (order: DiamondOrderDoc) => {
    setBusyId(order.id);
    setMsg(null);
    try {
      await adminApproveOrder(order, order.packageId === 'm899' ? 'Monthly VIP activated + 1500 diamonds' : 'Payment verified');
      setMsg(
        order.packageId === 'm899'
          ? `Approved! Monthly VIP + ${order.diamonds} Diamonds activated for ${order.playerName}.`
          : `Approved! +${order.diamonds} Diamonds sent to ${order.playerName}.`
      );
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Approve failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (order: DiamondOrderDoc) => {
    setBusyId(order.id);
    setMsg(null);
    try {
      await adminRejectOrder(order.id, 'Payment not received');
      setMsg(`Rejected order from ${order.playerName}.`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Reject failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0f172a]/75 p-3">
      <div className="modal-pop flex max-h-[92vh] w-full max-w-[680px] flex-col overflow-hidden rounded-3xl border-[3px] border-[#facc15] bg-[#fffaf0] shadow-[0_12px_0_rgba(15,23,42,0.45)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[#e5dac1] bg-[#0f172a] px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#facc15]" />
            <h2 className="font-display text-xl font-bold">Admin Approval Panel</h2>
            {pendingOrders.length > 0 && (
              <span className="rounded-full bg-[#ef4444] px-2 py-0.5 text-[11px] font-black">
                {pendingOrders.length} Pending
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-white/15 hover:bg-white/25"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b-2 border-[#e5dac1] bg-[#f5efe0] px-4 py-2">
          <button
            type="button"
            onClick={() => setTab('analytics')}
            className={`font-display flex cursor-pointer items-center gap-1.5 rounded-xl border-2 px-3 py-1 text-xs font-bold sm:text-sm ${
              tab === 'analytics' ? 'border-[#182230] bg-[#22c55e] text-[#0f172a]' : 'border-transparent bg-white/60 text-[#334155]'
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-[#15803d] animate-pulse" />
            Players ({analytics.liveActive} Live)
          </button>
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`font-display cursor-pointer rounded-xl border-2 px-3 py-1 text-xs font-bold sm:text-sm ${
              tab === 'orders' ? 'border-[#182230] bg-[#facc15] text-[#0f172a]' : 'border-transparent bg-white/60 text-[#334155]'
            }`}
          >
            Payment Orders ({pendingOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('qr')}
            className={`font-display flex cursor-pointer items-center gap-1 rounded-xl border-2 px-3 py-1 text-xs font-bold sm:text-sm ${
              tab === 'qr' ? 'border-[#182230] bg-[#facc15] text-[#0f172a]' : 'border-transparent bg-white/60 text-[#334155]'
            }`}
          >
            <QrCode className="h-4 w-4" /> My QR &amp; UPI
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 text-[#0f172a]">
          {msg && (
            <div className="mb-3 rounded-xl border border-[#182230]/15 bg-[#e0f2fe] px-3 py-2 text-xs font-bold text-[#0c4a6e]">
              {msg}
            </div>
          )}

          {tab === 'analytics' && (
            <div className="space-y-4">
              {/* Top 4 Live Metrics */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-2xl border-2 border-[#16a34a] bg-[#dcfce7] p-3">
                  <div className="flex items-center justify-between text-[10px] font-black text-[#166534] uppercase">
                    <span>Abhi Live</span>
                    <Activity className="h-3.5 w-3.5 text-[#16a34a]" />
                  </div>
                  <div className="font-display mt-1 text-2xl font-black tabular-nums text-[#14532d]">
                    {analytics.liveActive}
                  </div>
                  <div className="text-[10px] font-bold text-[#15803d]">
                    Lobby: {analytics.liveLobby}
                  </div>
                </div>

                <div className="rounded-2xl border-2 border-[#ea580c] bg-[#ffedd5] p-3">
                  <div className="flex items-center justify-between text-[10px] font-black text-[#9a3412] uppercase">
                    <span>Playing Me</span>
                    <Gamepad2 className="h-3.5 w-3.5 text-[#ea580c]" />
                  </div>
                  <div className="font-display mt-1 text-2xl font-black tabular-nums text-[#7c2d12]">
                    {analytics.livePlaying}
                  </div>
                  <div className="text-[10px] font-bold text-[#c2410c]">
                    Match ke andar
                  </div>
                </div>

                <div className="rounded-2xl border-2 border-[#dc2626] bg-[#fee2e2] p-3">
                  <div className="flex items-center justify-between text-[10px] font-black text-[#991b1b] uppercase">
                    <span>Chod Diya</span>
                    <UserMinus className="h-3.5 w-3.5 text-[#dc2626]" />
                  </div>
                  <div className="font-display mt-1 text-2xl font-black tabular-nums text-[#7f1d1d]">
                    {analytics.bouncedCount}
                  </div>
                  <div className="text-[10px] font-bold text-[#b91c1c]">
                    Dekh kar chale gaye
                  </div>
                </div>

                <div className="rounded-2xl border-2 border-[#0284c7] bg-[#e0f2fe] p-3">
                  <div className="flex items-center justify-between text-[10px] font-black text-[#075985] uppercase">
                    <span>Total Players</span>
                    <Users className="h-3.5 w-3.5 text-[#0284c7]" />
                  </div>
                  <div className="font-display mt-1 text-2xl font-black tabular-nums text-[#0c4a6e]">
                    {analytics.totalPlayers}
                  </div>
                  <div className="text-[10px] font-bold text-[#0369a1]">
                    {analytics.signedInCount} Login · {analytics.guestCount} Guest
                  </div>
                </div>
              </div>

              {/* Top Players Header + Sort + Refresh */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-display flex items-center gap-1.5 text-sm font-black text-[#0f172a] sm:text-base">
                  <Crown className="h-4 w-4 text-[#d97706]" /> Jada Kon Khelta Hai (Top Players)
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['playtime', 'matches', 'wins'] as const).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSortBy(key)}
                      className={`cursor-pointer rounded-lg border-2 px-2 py-0.5 text-[10px] font-black uppercase ${
                        sortBy === key
                          ? 'border-[#182230] bg-[#0f172a] text-[#facc15]'
                          : 'border-[#cbd5e1] bg-white text-[#475569]'
                      }`}
                    >
                      {key === 'playtime' ? 'Time' : key === 'matches' ? 'Matches' : 'Wins'}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => void refreshServer()}
                    className="flex cursor-pointer items-center gap-1 rounded-lg border-2 border-[#182230] bg-[#facc15] px-2 py-0.5 text-[10px] font-black text-[#0f172a]"
                  >
                    <RefreshCw className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
                  </button>
                </div>
              </div>

              {/* Player Leaderboard */}
              {analytics.rows.length === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-[#cbd5e1] bg-white p-5 text-center text-xs font-bold text-[#64748b]">
                  Abhi koi player activity record nahi hui hai. Jaise hi log game kholenge ya khelenge, yahan turant dikhega!
                </div>
              ) : (
                <div className="max-h-[290px] space-y-2 overflow-y-auto pr-1">
                  {analytics.rows.slice(0, 50).map((p, idx) => (
                    <div
                      key={p.key}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 bg-white px-3 py-2 ${
                        idx === 0
                          ? 'border-[#f59e0b] bg-[#fffbeb]'
                          : p.isLive
                          ? 'border-[#22c55e]/60'
                          : 'border-[#182230]/15'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-xs font-black ${
                            idx === 0
                              ? 'bg-[#facc15] text-[#0f172a]'
                              : idx === 1
                              ? 'bg-[#e2e8f0] text-[#0f172a]'
                              : idx === 2
                              ? 'bg-[#fed7aa] text-[#9a3412]'
                              : 'bg-[#f1f5f9] text-[#475569]'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="font-display truncate text-sm font-black text-[#0f172a]">
                              {p.name}
                            </span>
                            {p.isGuest && (
                              <span className="rounded bg-[#64748b] px-1.5 py-0.5 text-[8px] font-black text-white uppercase">
                                GUEST
                              </span>
                            )}
                            {p.vipActive && (
                              <span className="rounded bg-[#9333ea] px-1.5 py-0.5 text-[8px] font-black text-[#fef08a] uppercase">
                                VIP
                              </span>
                            )}
                            <span
                              className={`rounded px-1.5 py-0.5 text-[8px] font-black uppercase ${
                                p.isLive && p.status === 'playing'
                                  ? 'bg-[#ea580c] text-white'
                                  : p.isLive
                                  ? 'bg-[#22c55e] text-[#0f172a]'
                                  : p.isBounced
                                  ? 'bg-[#fee2e2] text-[#991b1b]'
                                  : 'bg-[#e2e8f0] text-[#475569]'
                              }`}
                            >
                              {p.isLive && p.status === 'playing'
                                ? 'PLAYING'
                                : p.isLive
                                ? p.status === 'viewing'
                                  ? 'OPENING'
                                  : 'LOBBY'
                                : p.isBounced
                                ? 'DEKH KAR GAYA'
                                : 'OFFLINE'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[10px] font-bold text-[#64748b]">
                            <span>{p.isGuest ? 'Guest Session' : `UID ${p.shortUid}`}</span>
                            <span>·</span>
                            <span className="flex items-center gap-0.5">
                              <Clock className="h-2.5 w-2.5" /> {formatLastSeen(p.lastSeenMs, p.isLive, nowMs)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 text-right text-[11px] font-black">
                        <div className="rounded-lg bg-[#f8fafc] px-2 py-1">
                          <div className="text-[8px] font-bold text-[#64748b] uppercase">Time</div>
                          <div className="text-[#0f172a] tabular-nums">{formatDuration(p.totalPlaySeconds)}</div>
                        </div>
                        <div className="rounded-lg bg-[#f8fafc] px-2 py-1">
                          <div className="text-[8px] font-bold text-[#64748b] uppercase">Match</div>
                          <div className="text-[#0f172a] tabular-nums">{p.matchesPlayed}</div>
                        </div>
                        <div className="rounded-lg bg-[#f8fafc] px-2 py-1">
                          <div className="text-[8px] font-bold text-[#64748b] uppercase">Wins</div>
                          <div className="text-[#d97706] tabular-nums">{p.wins}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="rounded-xl bg-[#f1f5f9] px-3 py-1.5 text-[10px] font-bold text-[#475569]">
                Note: Google signed-in players ka data permanently save hota hai; Guest players live server par count hote hain.
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className="space-y-4">
              <div>
                <h3 className="mb-2 text-xs font-black tracking-wider text-[#92400e] uppercase">
                  Waiting for Your Approval (Yes / No)
                </h3>
                {pendingOrders.length === 0 ? (
                  <div className="rounded-2xl border-2 border-dashed border-[#cbd5e1] bg-white p-5 text-center text-xs font-bold text-[#64748b]">
                    Koi pending payment request nahi hai abhi.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {pendingOrders.map((o) => (
                      <div
                        key={o.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#f59e0b] bg-white p-3"
                      >
                        <div>
                          <div className="font-display flex items-center gap-1.5 text-base font-bold">
                            <span>{o.playerName}</span>
                            <span className="text-[#0284c7] flex items-center gap-0.5">
                              <Gem className="h-4 w-4" /> +{o.diamonds}
                            </span>
                            <span className="rounded bg-[#0f172a] px-2 py-0.5 text-xs text-[#facc15]">
                              ₹{o.priceInr}
                            </span>
                            {o.packageId === 'm899' && (
                              <span className="rounded bg-[#9333ea] px-2 py-0.5 text-[10px] font-black text-[#fef08a] uppercase">
                                Monthly VIP
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-xs font-bold text-[#475569]">
                            UTR / Ref: <span className="text-[#0f172a]">{o.utr}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busyId === o.id}
                            onClick={() => void handleApprove(o)}
                            className="font-display flex cursor-pointer items-center gap-1 rounded-xl border-2 border-[#182230] bg-[#22c55e] px-3.5 py-1.5 text-sm font-bold text-[#0f172a] disabled:opacity-50"
                          >
                            <Check className="h-4 w-4" strokeWidth={3} /> YES (Add)
                          </button>
                          <button
                            type="button"
                            disabled={busyId === o.id}
                            onClick={() => void handleReject(o)}
                            className="font-display flex cursor-pointer items-center gap-1 rounded-xl border-2 border-[#182230] bg-[#ef4444] px-3 py-1.5 text-sm font-bold text-white disabled:opacity-50"
                          >
                            <XCircle className="h-4 w-4" /> NO
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {doneOrders.length > 0 && (
                <div>
                  <h3 className="mb-2 text-xs font-black tracking-wider text-[#64748b] uppercase">
                    Recent History
                  </h3>
                  <div className="space-y-1.5">
                    {doneOrders.slice(0, 15).map((o) => (
                      <div
                        key={o.id}
                        className="flex items-center justify-between rounded-xl border border-[#e2e8f0] bg-white px-3 py-2 text-xs font-bold"
                      >
                        <span>
                          {o.playerName} · {o.diamonds}💎 (₹{o.priceInr}) · UTR {o.utr}
                        </span>
                        <span
                          className={
                            o.status === 'approved' ? 'text-[#16a34a] uppercase' : 'text-[#dc2626] uppercase'
                          }
                        >
                          {o.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'qr' && (
            <form onSubmit={handleSaveQr} className="grid grid-cols-1 gap-4 sm:grid-cols-[190px_1fr]">
              <div className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-[#94a3b8] bg-white p-3">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt="Uploaded QR" className="max-h-48 w-full rounded-xl bg-white object-contain" />
                ) : (
                  <div className="flex h-36 w-36 items-center justify-center rounded-xl bg-[#f1f5f9] text-center text-[11px] font-bold text-[#64748b]">
                    Upload your QR PNG/JPG
                  </div>
                )}
                <label className="font-display flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#182230] bg-[#facc15] px-3 py-1.5 text-xs font-bold">
                  <Upload className="h-3.5 w-3.5" /> Choose QR Image
                  <input type="file" accept="image/*" onChange={handleQrFile} className="hidden" />
                </label>
              </div>

              <div className="flex flex-col gap-3">
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#334155]">UPI ID</label>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="yourname@upi"
                    maxLength={100}
                    className="w-full rounded-xl border-2 border-[#182230]/25 bg-white px-3 py-2 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#334155]">Payee Name</label>
                  <input
                    type="text"
                    value={upiName}
                    onChange={(e) => setUpiName(e.target.value)}
                    placeholder="Your Name"
                    maxLength={60}
                    className="w-full rounded-xl border-2 border-[#182230]/25 bg-white px-3 py-2 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#334155]">Note for Players</label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Pay karke UTR ID daalein, 5 min me Diamonds mil jayenge."
                    maxLength={180}
                    className="w-full rounded-xl border-2 border-[#182230]/25 bg-white px-3 py-2 text-sm font-bold"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingQr}
                  className="font-display cursor-pointer rounded-xl border-2 border-[#182230] bg-[#ff6b2b] py-2.5 text-sm font-bold text-white shadow-[0_3px_0_rgba(15,23,42,0.28)]"
                >
                  {savingQr ? 'Saving...' : 'Save QR & UPI Details'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
