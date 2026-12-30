import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Award,
  Copy,
  Crown,
  Gem,
  Globe,
  HelpCircle,
  LogIn,
  MapPin,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  PawPrint,
  Play,
  RotateCcw,
  Settings,
  ShieldCheck,
  Shirt,
  Snowflake,
  Sparkles,
  Store,
  Swords,
  Trophy,
  User as UserIcon,
  Users,
  WifiOff,
} from 'lucide-react';
import { AdminPanelModal } from './components/AdminPanelModal';
import { AuthGateModal } from './components/AuthGateModal';
import { DiamondStoreModal, type StoreTab } from './components/DiamondStoreModal';
import { FriendsSidebar } from './components/FriendsSidebar';
import { GameIntroOverlay } from './components/GameIntroOverlay';
import { HowToPlayModal } from './components/HowToPlayModal';
import { Hud } from './components/Hud';
import { MicPermissionModal } from './components/MicPermissionModal';
import {
  BooyahPassModal,
  CharactersModal,
  CustomRoomsModal,
  GuildModal,
  LevelUpModal,
  PetsModal,
  SettingsModal,
  VendingMachineModal,
} from './components/LobbyModals';
import { ProfileModal } from './components/ProfileModal';
import { type GoldRoyaleItem } from './game/weaponsCatalog';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RotateOverlay } from './components/RotateOverlay';
import { TouchControls } from './components/TouchControls';
import { BooyahEngine } from './game/engine';
import {
  BOOYAH_PASS_PRICE_DIAMONDS,
  type BooyahTierDef,
  CHARACTERS,
  type CustomMatchFormat,
  type EmoteId,
  getLevelFromXp,
  getRankFromLevel,
  getShortUid,
  GUN_SKINS,
  HudSnapshot,
  type LevelUpRewardDef,
  type LuckRoyaleItem,
  type MapVariant,
  ONLINE_MAX_PLAYERS,
  ONLINE_MIN_PLAYERS,
  PETS,
  type PlayMode,
  SKINS,
} from './game/types';
import { auth } from './lib/firebase';
import {
  GLOBAL_ROOM_ID,
  leaveOnlineRoom,
  type OnlinePlayerState,
  publishMyOnlineState,
  sendOnlineHit,
  subscribeIncomingHits,
  subscribeOnlinePlayers,
} from './lib/onlineService';
import {
  createCustomRoom,
  createGuild,
  type CustomRoomDoc,
  deleteMatchInvite,
  findProfileByShortUid,
  type FriendRequestDoc,
  type GuildDoc,
  joinCustomRoom,
  joinGuild,
  type MatchInviteDoc,
  type ProfileLikeDoc,
  type PublicProfileDoc,
  publishPublicProfile,
  respondFriendRequest,
  sendFriendRequest,
  sendMatchInvite,
  sendProfileLike,
  setCustomRoomStatus,
  subscribeCustomRooms,
  subscribeGuilds,
  subscribeIncomingInvites,
  subscribeMyFriendRequests,
  subscribeProfileLikes,
  subscribePublicProfiles,
} from './lib/socialService';
import { RealtimeClient } from './lib/realtimeClient';
import { VoiceChatManager, type VoiceStatus } from './lib/voiceChat';
import {
  type AdminWalletRow,
  type ActivityStatus,
  getAnalyticsSessionId,
  loadLocalPlayStats,
  type PlayerActivityRow,
  saveLocalPlayStats,
  sendServerHeartbeat,
  sendServerLeaveBeacon,
  subscribeAdminPlayerActivities,
  subscribeAdminWallets,
  syncPlayerActivityToFirestore,
} from './lib/analyticsService';
import {
  claimDailyMembershipDiamonds,
  type DiamondOrderDoc,
  ensureWallet,
  isUserAdmin,
  type PaymentSettingsDoc,
  saveVipInstagramHandle,
  signInWithGoogle,
  signOutAccount,
  subscribeAllOrdersForAdmin,
  subscribeMyOrders,
  subscribePaymentSettings,
  subscribeWallet,
  updateWalletSkinOrStats,
  type WalletDoc,
} from './lib/walletService';

type LobbyModal = null | 'characters' | 'pets' | 'booyah' | 'levelup' | 'settings' | 'guild' | 'custom';

const NEW_REWARDS_KEY = 'agni_new_rewards_v1';
interface NewRewardsState {
  skins: string[];
  gunSkins: string[];
  characters: string[];
  pets: string[];
}
const EMPTY_NEW_REWARDS: NewRewardsState = { skins: [], gunSkins: [], characters: [], pets: [] };

function loadNewRewards(): NewRewardsState {
  try {
    const raw = window.localStorage.getItem(NEW_REWARDS_KEY);
    if (!raw) return EMPTY_NEW_REWARDS;
    const parsed = JSON.parse(raw) as Partial<NewRewardsState>;
    return {
      skins: Array.isArray(parsed.skins) ? parsed.skins.filter((x) => typeof x === 'string') : [],
      gunSkins: Array.isArray(parsed.gunSkins) ? parsed.gunSkins.filter((x) => typeof x === 'string') : [],
      characters: Array.isArray(parsed.characters) ? parsed.characters.filter((x) => typeof x === 'string') : [],
      pets: Array.isArray(parsed.pets) ? parsed.pets.filter((x) => typeof x === 'string') : [],
    };
  } catch {
    return EMPTY_NEW_REWARDS;
  }
}

function saveNewRewards(next: NewRewardsState): void {
  try {
    window.localStorage.setItem(NEW_REWARDS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BooyahEngine | null>(null);
  const userRef = useRef<User | null>(null);
  const walletRef = useRef<WalletDoc | null>(null);
  const snapRef = useRef<HudSnapshot | null>(null);

  const [snap, setSnap] = useState<HudSnapshot | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [wallet, setWallet] = useState<WalletDoc | null>(null);
  const [myOrders, setMyOrders] = useState<DiamondOrderDoc[]>([]);
  const [adminOrders, setAdminOrders] = useState<DiamondOrderDoc[]>([]);
  const [adminWallets, setAdminWallets] = useState<AdminWalletRow[]>([]);
  const [adminActivities, setAdminActivities] = useState<PlayerActivityRow[]>([]);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettingsDoc | null>(null);

  // Social & Multiplayer State
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayerState[]>([]);
  const [profiles, setProfiles] = useState<PublicProfileDoc[]>([]);
  const [profileLikes, setProfileLikes] = useState<ProfileLikeDoc[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequestDoc[]>([]);
  const [matchInvites, setMatchInvites] = useState<MatchInviteDoc[]>([]);
  const [guilds, setGuilds] = useState<GuildDoc[]>([]);
  const [customRooms, setCustomRooms] = useState<CustomRoomDoc[]>([]);
  const [showSquadPanel, setShowSquadPanel] = useState(true);

  const [playMode, setPlayMode] = useState<PlayMode>('offline');
  const [currentRoomId, setCurrentRoomId] = useState<string>(GLOBAL_ROOM_ID);
  const currentRoomIdRef = useRef<string>(GLOBAL_ROOM_ID);
  const realtimeRef = useRef<RealtimeClient | null>(null);
  const voiceRef = useRef<VoiceChatManager | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>({
    micActive: false,
    micMuted: false,
    speakerMuted: false,
    localSpeaking: false,
    speakingUserIds: [],
    voicePeers: [],
    error: null,
  });
  const [onlinePlayerTarget, setOnlinePlayerTarget] = useState(28);
  const [storeTab, setStoreTab] = useState<StoreTab | null>(null);
  const [lobbyModal, setLobbyModal] = useState<LobbyModal>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [showMicHelp, setShowMicHelp] = useState(false);
  const [micHelpReason, setMicHelpReason] = useState<string | null>(null);
  const [showProfile, setShowProfile] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [vendingOpen, setVendingOpen] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [guestMode, setGuestMode] = useState(false);
  const [newRewards, setNewRewards] = useState<NewRewardsState>(() => loadNewRewards());

  const markNewReward = useCallback((kind: keyof NewRewardsState, id: string) => {
    if (!id) return;
    setNewRewards((prev) => {
      if (prev[kind].includes(id)) return prev;
      const next: NewRewardsState = { ...prev, [kind]: [...prev[kind], id] };
      saveNewRewards(next);
      return next;
    });
  }, []);

  const clearNewReward = useCallback((kind: keyof NewRewardsState, id: string) => {
    setNewRewards((prev) => {
      if (!prev[kind].includes(id)) return prev;
      const next: NewRewardsState = { ...prev, [kind]: prev[kind].filter((x) => x !== id) };
      saveNewRewards(next);
      return next;
    });
  }, []);

  const clearNewCategory = useCallback((kind: keyof NewRewardsState) => {
    setNewRewards((prev) => {
      if (prev[kind].length === 0) return prev;
      const next: NewRewardsState = { ...prev, [kind]: [] };
      saveNewRewards(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        const docEl = document.documentElement as HTMLElement & {
          webkitRequestFullscreen?: () => Promise<void>;
        };
        if (docEl.requestFullscreen) await docEl.requestFullscreen();
        else if (docEl.webkitRequestFullscreen) await docEl.webkitRequestFullscreen();
        const orient = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
        if (orient?.lock) {
          await orient.lock('landscape').catch(() => {});
        }
      }
    } catch {
      // Ignore if embedded browser blocks fullscreen
    }
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  const desiredOnlineMap: MapVariant = onlinePlayerTarget >= 25 ? 'india' : 'normal';
  const lobbyPreviewMap: MapVariant = playMode === 'online' ? desiredOnlineMap : 'normal';

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    walletRef.current = wallet;
  }, [wallet]);

  useEffect(() => {
    snapRef.current = snap;
  }, [snap]);

  useEffect(() => {
    currentRoomIdRef.current = currentRoomId;
  }, [currentRoomId]);

  useEffect(() => {
    if (voiceStatus.error) {
      setMicHelpReason(voiceStatus.error);
      setShowMicHelp(true);
      voiceRef.current?.clearError();
    }
  }, [voiceStatus.error]);

  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new BooyahEngine(mountRef.current, (next) => {
      setSnap(next);
    });
    engine.setOnMatchEnd(({ coinsEarned, xpEarned, newLevel, isVictory, kills }) => {
      const prevStats = loadLocalPlayStats();
      const nextStats = {
        ...prevStats,
        totalKills: prevStats.totalKills + Math.max(0, Math.floor(kills)),
      };
      saveLocalPlayStats(nextStats);
      const u = userRef.current;
      const w = walletRef.current;
      if (!u || !w) {
        sendServerHeartbeat({
          sessionId: getAnalyticsSessionId(),
          userId: '',
          shortUid: 'GUEST',
          displayName: 'Guest',
          isGuest: true,
          status: 'lobby',
          ...nextStats,
        });
        return;
      }
      void syncPlayerActivityToFirestore(u, 'lobby', nextStats);
      sendServerHeartbeat({
        sessionId: getAnalyticsSessionId(),
        userId: u.uid,
        shortUid: getShortUid(u.uid),
        displayName: (u.displayName || u.email?.split('@')[0] || 'Player').slice(0, 32),
        isGuest: false,
        status: 'lobby',
        ...nextStats,
      });
      const safeCoinDelta = Math.min(450, Math.max(0, Math.floor(coinsEarned)));
      const vipXpMult = w.membershipActive ? 2 : 1;
      const nextXp = (w.xp ?? 0) + Math.max(0, Math.floor(xpEarned * vipXpMult));
      void updateWalletSkinOrStats(u.uid, {
        coins: w.coins + safeCoinDelta,
        xp: nextXp,
        level: Math.max(newLevel, getLevelFromXp(nextXp).level),
        wins: w.wins + (isVictory ? 1 : 0),
        bestKills: Math.max(w.bestKills, kills),
      }).catch(() => {});
    });
    engine.setOnlineHandlers(
      (state) => {
        const u = userRef.current;
        if (!u) return;
        const activeRoom = currentRoomIdRef.current || GLOBAL_ROOM_ID;
        const displayName = (u.displayName || u.email?.split('@')[0] || 'Player').slice(0, 32);
        // Push instantly over low-latency WebSocket server when connected
        if (realtimeRef.current?.isConnected()) {
          realtimeRef.current.sendState({
            ...state,
            crouching: Boolean(state.crouching),
            downed: Boolean(state.downed),
            mapVariant: snapRef.current?.mapVariant ?? 'normal',
          });
        }
        // Keep Firestore presence updated too for discovery/fallback
        void publishMyOnlineState(activeRoom, {
          userId: u.uid,
          displayName,
          ...state,
        });
      },
      (targetUserId, damage, weapon, headshot) => {
        const u = userRef.current;
        if (!u) return;
        const activeRoom = currentRoomIdRef.current || GLOBAL_ROOM_ID;
        if (realtimeRef.current?.isConnected()) {
          realtimeRef.current.sendHit(targetUserId, damage, weapon, headshot);
        } else {
          void sendOnlineHit(activeRoom, {
            fromId: u.uid,
            fromName: (u.displayName || u.email?.split('@')[0] || 'Player').slice(0, 32),
            toId: targetUserId,
            damage,
            weapon,
            headshot,
          });
        }
      },
      (x, y, z, rotY, skinId) => {
        realtimeRef.current?.sendGlooWall(x, y, z, rotY, skinId);
      }
    );
    engineRef.current = engine;
    return () => {
      engine.setOnMatchEnd(undefined);
      engine.setOnlineHandlers(undefined, undefined);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Keep engine lobby preview map synced with mode / online player slider
  useEffect(() => {
    engineRef.current?.setMode(playMode);
    if (snapRef.current?.phase === 'lobby') {
      engineRef.current?.setMapVariant(lobbyPreviewMap);
    }
  }, [playMode, lobbyPreviewMap]);

  // Auth & Firestore wallet/order/social subscriptions
  useEffect(() => {
    let unsubWallet: (() => void) | undefined;
    let unsubMyOrders: (() => void) | undefined;
    let unsubAdminOrders: (() => void) | undefined;
    let unsubAdminWallets: (() => void) | undefined;
    let unsubAdminActivities: (() => void) | undefined;
    let unsubSettings: (() => void) | undefined;
    let unsubProfiles: (() => void) | undefined;
    let unsubLikes: (() => void) | undefined;
    let unsubReqs: (() => void) | undefined;
    let unsubInvites: (() => void) | undefined;
    let unsubGuilds: (() => void) | undefined;
    let unsubRooms: (() => void) | undefined;
    let cancelled = false;

    const clearSubs = () => {
      unsubWallet?.();
      unsubMyOrders?.();
      unsubAdminOrders?.();
      unsubAdminWallets?.();
      unsubAdminActivities?.();
      unsubSettings?.();
      unsubProfiles?.();
      unsubLikes?.();
      unsubReqs?.();
      unsubInvites?.();
      unsubGuilds?.();
      unsubRooms?.();
      unsubWallet = undefined;
      unsubMyOrders = undefined;
      unsubAdminOrders = undefined;
      unsubAdminWallets = undefined;
      unsubAdminActivities = undefined;
      unsubSettings = undefined;
      unsubProfiles = undefined;
      unsubLikes = undefined;
      unsubReqs = undefined;
      unsubInvites = undefined;
      unsubGuilds = undefined;
      unsubRooms = undefined;
    };

    const syncEngineFromWallet = (w: WalletDoc) => {
      engineRef.current?.syncStatsFromCloud(
        w.coins,
        w.wins,
        w.bestKills,
        w.unlockedSkins,
        w.activeSkin,
        w.unlockedGunSkins,
        w.activeGunSkin,
        {
          xp: w.xp,
          unlockedCharacters: w.unlockedCharacters,
          activeCharacter: w.activeCharacter,
          unlockedPets: w.unlockedPets,
          activePet: w.activePet,
        }
      );
    };

    const unsubAuth = onAuthStateChanged(auth, async (nextUser) => {
      clearSubs();
      setUser(nextUser);
      setAuthLoading(false);
      setAuthError(null);

      if (!nextUser) {
        setWallet(null);
        setMyOrders([]);
        setAdminOrders([]);
        setAdminWallets([]);
        setAdminActivities([]);
        setPaymentSettings(null);
        setProfiles([]);
        setProfileLikes([]);
        setFriendRequests([]);
        setMatchInvites([]);
        setGuilds([]);
        setCustomRooms([]);
        setShowAdmin(false);
        return;
      }

      try {
        const localSnap = snapRef.current;
        const initialWallet = await ensureWallet(
          nextUser,
          localSnap?.coins ?? 0,
          localSnap?.unlockedSkins ?? ['ranger'],
          localSnap?.activeSkin ?? 'ranger'
        );
        if (cancelled) return;
        setWallet(initialWallet);
        syncEngineFromWallet(initialWallet);
        void publishPublicProfile({
          userId: nextUser.uid,
          shortUid: getShortUid(nextUser.uid),
          displayName: nextUser.displayName || nextUser.email?.split('@')[0] || 'Player',
          level: initialWallet.level ?? 1,
          activeSkin: initialWallet.activeSkin || 'ranger',
          activeCharacter: initialWallet.activeCharacter ?? 'recruit',
          guildName: '',
          vipActive: Boolean(initialWallet.membershipActive),
          instagramHandle: initialWallet.instagramHandle || '',
        });
      } catch {
        // Keep local wallet responsive if initial cloud sync fails
      }

      if (cancelled) return;

      unsubWallet = subscribeWallet(nextUser.uid, (w) => {
        if (!w) return;
        setWallet(w);
        syncEngineFromWallet(w);
      });

      unsubMyOrders = subscribeMyOrders(nextUser.uid, setMyOrders);
      unsubSettings = subscribePaymentSettings(setPaymentSettings);
      unsubProfiles = subscribePublicProfiles(setProfiles);
      unsubLikes = subscribeProfileLikes(setProfileLikes);
      unsubReqs = subscribeMyFriendRequests(nextUser.uid, setFriendRequests);
      unsubInvites = subscribeIncomingInvites(nextUser.uid, setMatchInvites);
      unsubGuilds = subscribeGuilds(setGuilds);
      unsubRooms = subscribeCustomRooms(setCustomRooms);

      if (isUserAdmin(nextUser)) {
        unsubAdminOrders = subscribeAllOrdersForAdmin(setAdminOrders);
        unsubAdminWallets = subscribeAdminWallets(setAdminWallets);
        unsubAdminActivities = subscribeAdminPlayerActivities(setAdminActivities);
      } else {
        setAdminOrders([]);
        setAdminWallets([]);
        setAdminActivities([]);
        setShowAdmin(false);
      }
    });

    return () => {
      cancelled = true;
      clearSubs();
      unsubAuth();
    };
  }, []);

  // Lightweight live analytics heartbeat (tracks ALL visitors including Guests + signed-in players)
  useEffect(() => {
    const sid = getAnalyticsSessionId();
    const getStatus = (): ActivityStatus => {
      const p = snapRef.current?.phase;
      if (p === 'warmup' || p === 'plane' || p === 'skydive' || p === 'playing' || p === 'paused' || p === 'spectating') {
        return 'playing';
      }
      if (!introDone) return 'viewing';
      return 'lobby';
    };

    const emitBeat = (addSeconds: number, syncFirestore: boolean) => {
      const stats = loadLocalPlayStats();
      if (addSeconds > 0 && document.visibilityState === 'visible') {
        stats.totalPlaySeconds += addSeconds;
        saveLocalPlayStats(stats);
      }
      const status = getStatus();
      const u = userRef.current;
      sendServerHeartbeat({
        sessionId: sid,
        userId: u?.uid ?? '',
        shortUid: u ? getShortUid(u.uid) : 'GUEST',
        displayName: u ? (u.displayName || u.email?.split('@')[0] || 'Player').slice(0, 32) : 'Guest',
        isGuest: !u,
        status,
        ...stats,
      });
      if (syncFirestore && u) {
        void syncPlayerActivityToFirestore(u, status, stats);
      }
    };

    // Immediate beat when intro/lobby/auth state changes
    emitBeat(0, true);

    let tickCount = 0;
    const iv = window.setInterval(() => {
      tickCount++;
      emitBeat(20, tickCount % 2 === 0);
    }, 20000);

    const onLeave = () => {
      const stats = loadLocalPlayStats();
      sendServerLeaveBeacon({
        sessionId: sid,
        matchesPlayed: stats.matchesPlayed,
        totalPlaySeconds: stats.totalPlaySeconds,
      });
      const u = userRef.current;
      if (u) {
        void syncPlayerActivityToFirestore(u, 'left', stats);
      }
    };

    window.addEventListener('pagehide', onLeave);
    window.addEventListener('beforeunload', onLeave);
    return () => {
      window.clearInterval(iv);
      window.removeEventListener('pagehide', onLeave);
      window.removeEventListener('beforeunload', onLeave);
    };
  }, [introDone, user?.uid, snap?.phase]);

  // Online Mode real-time room sync (WebSocket + WebRTC Voice Chat + Firestore fallback)
  useEffect(() => {
    if (playMode !== 'online' || !user) {
      voiceRef.current?.disableMic();
      realtimeRef.current?.disconnect();
      setOnlinePlayers([]);
      return;
    }

    const activeRoom = currentRoomId || GLOBAL_ROOM_ID;
    let wsPlayers: OnlinePlayerState[] = [];
    let fsPlayers: OnlinePlayerState[] = [];

    const mergeAndSync = () => {
      const map = new Map<string, OnlinePlayerState>();
      fsPlayers.forEach((p) => {
        if (p.userId !== user.uid) map.set(p.userId, p);
      });
      wsPlayers.forEach((p) => {
        if (p.userId !== user.uid) map.set(p.userId, p);
      });
      const merged = Array.from(map.values());
      setOnlinePlayers(merged);
      engineRef.current?.syncOnlinePlayers(merged, user.uid);
    };

    const rt = new RealtimeClient({
      onPlayersUpdate: (players) => {
        wsPlayers = players;
        mergeAndSync();
      },
      onIncomingHit: (hit) => {
        engineRef.current?.applyIncomingOnlineHit(hit.damage, hit.fromName, hit.weapon, hit.headshot);
      },
      onIncomingGloo: (gloo) => {
        engineRef.current?.spawnRemoteGlooWall(gloo.x, gloo.y, gloo.z, gloo.rotY, gloo.skinId);
      },
      onVoicePeersUpdate: (peers, joinedPeerId, leftPeerId) => {
        voiceRef.current?.handleVoicePeersUpdate(peers, joinedPeerId, leftPeerId);
      },
      onVoiceSpeaking: (_peerId, userId, speaking) => {
        voiceRef.current?.handleRemoteSpeaking(userId, speaking);
      },
      onRtcSignal: (sig) => {
        void voiceRef.current?.handleRtcSignal(sig);
      },
    });
    const voice = new VoiceChatManager(rt, setVoiceStatus);
    realtimeRef.current = rt;
    voiceRef.current = voice;

    rt.connect({
      roomId: activeRoom,
      userId: user.uid,
      shortUid: getShortUid(user.uid),
      displayName: (user.displayName || user.email?.split('@')[0] || 'Player').slice(0, 24),
    });

    const unsubPlayers = subscribeOnlinePlayers(activeRoom, (players) => {
      fsPlayers = players;
      mergeAndSync();
    });

    const unsubHits = subscribeIncomingHits(activeRoom, user.uid, (hit) => {
      engineRef.current?.applyIncomingOnlineHit(hit.damage, hit.fromName, hit.weapon, hit.headshot);
    });

    return () => {
      voice.disableMic();
      rt.disconnect();
      if (realtimeRef.current === rt) realtimeRef.current = null;
      if (voiceRef.current === voice) voiceRef.current = null;
      unsubPlayers();
      unsubHits();
      void leaveOnlineRoom(activeRoom, user.uid);
    };
  }, [playMode, user, currentRoomId]);

  const handleToggleMic = useCallback(() => {
    if (playMode !== 'online' || !userRef.current) {
      setMicHelpReason('Online Voice Chat ke liye pehle Online mode choose karke Google se Login karo.');
      setShowMicHelp(true);
      return;
    }
    if (!voiceStatus.micActive) {
      showToast('Mic Popup aaye to "Allow" dabao! (Help ke liye Mic Help dekho)');
    }
    voiceRef.current?.toggleMicMute();
  }, [playMode, voiceStatus.micActive, showToast]);

  const handleToggleSpeaker = useCallback(() => {
    voiceRef.current?.toggleSpeakerMute();
  }, []);

  const handleSignIn = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch {
      setAuthError('Sign In nahi ho paya — popup allow karke dubara try karein.');
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthError(null);
    if (userRef.current) {
      await leaveOnlineRoom(GLOBAL_ROOM_ID, userRef.current.uid);
    }
    setPlayMode('offline');
    setGuestMode(false);
    setLobbyModal(null);
    await signOutAccount();
  }, []);

  const handleSelectMode = useCallback(
    async (mode: PlayMode) => {
      if (mode === 'online' && !userRef.current) {
        await handleSignIn();
        if (!auth.currentUser) return;
      }
      setPlayMode(mode);
      if (mode === 'online') {
        engineRef.current?.setMapVariant(onlinePlayerTarget >= 25 ? 'india' : 'normal');
      } else {
        engineRef.current?.setMapVariant('normal');
      }
    },
    [handleSignIn, onlinePlayerTarget]
  );

  const handleStartMatch = useCallback(() => {
    const prevStats = loadLocalPlayStats();
    const nextStats = { ...prevStats, matchesPlayed: prevStats.matchesPlayed + 1 };
    saveLocalPlayStats(nextStats);
    const u = userRef.current;
    sendServerHeartbeat({
      sessionId: getAnalyticsSessionId(),
      userId: u?.uid ?? '',
      shortUid: u ? getShortUid(u.uid) : 'GUEST',
      displayName: u ? (u.displayName || u.email?.split('@')[0] || 'Player').slice(0, 32) : 'Guest',
      isGuest: !u,
      status: 'playing',
      ...nextStats,
    });
    if (u) {
      void syncPlayerActivityToFirestore(u, 'playing', nextStats);
    }
    if (playMode === 'online') {
      engineRef.current?.startMatch({
        desiredPlayers: onlinePlayerTarget,
        mapVariant: desiredOnlineMap,
        unlimitedGloo: false,
      });
    } else {
      engineRef.current?.startMatch({
        desiredPlayers: 16,
        mapVariant: 'normal',
        unlimitedGloo: false,
      });
    }
  }, [playMode, onlinePlayerTarget, desiredOnlineMap]);

  const handleBuyOrEquipSkin = useCallback((skinId: string) => {
    const def = SKINS.find((s) => s.id === skinId);
    if (!def) return;
    const u = userRef.current;
    const w = walletRef.current;

    if (u && w) {
      if (w.unlockedSkins.includes(skinId)) {
        clearNewReward('skins', skinId);
        engineRef.current?.setActiveSkinVisual(skinId);
        void updateWalletSkinOrStats(u.uid, { activeSkin: skinId }).catch(() => {});
        return;
      }
      if (def.currency === 'diamonds') {
        if (w.diamonds < def.cost) {
          setStoreTab(def.royaleOnly ? 'luck' : 'diamonds');
          return;
        }
        const nextSkins = Array.from(new Set([...w.unlockedSkins, skinId]));
        engineRef.current?.setActiveSkinVisual(skinId);
        void updateWalletSkinOrStats(u.uid, {
          diamonds: w.diamonds - def.cost,
          unlockedSkins: nextSkins,
          activeSkin: skinId,
        }).catch(() => {});
        showToast(`${def.name} unlocked!`);
        return;
      }
      if (w.coins < def.cost) return;
      const nextSkins = Array.from(new Set([...w.unlockedSkins, skinId]));
      engineRef.current?.setActiveSkinVisual(skinId);
      void updateWalletSkinOrStats(u.uid, {
        coins: w.coins - def.cost,
        unlockedSkins: nextSkins,
        activeSkin: skinId,
      }).catch(() => {});
      return;
    }

    if (def.currency === 'diamonds') {
      setStoreTab(def.royaleOnly ? 'luck' : 'diamonds');
      return;
    }
    clearNewReward('skins', skinId);
    engineRef.current?.selectOrBuySkin(skinId);
  }, [clearNewReward, showToast]);

  const handleBuyOrEquipGunSkin = useCallback((gunSkinId: string) => {
    const def = GUN_SKINS.find((g) => g.id === gunSkinId);
    if (!def) return;
    const u = userRef.current;
    const w = walletRef.current;

    if (u && w) {
      if (w.unlockedGunSkins.includes(gunSkinId)) {
        clearNewReward('gunSkins', gunSkinId);
        engineRef.current?.setActiveGunSkinVisual(gunSkinId);
        void updateWalletSkinOrStats(u.uid, { activeGunSkin: gunSkinId }).catch(() => {});
        return;
      }
      if (def.currency === 'diamonds') {
        if (w.diamonds < def.cost) {
          setStoreTab(def.royaleOnly ? 'luck' : 'diamonds');
          return;
        }
        const nextGuns = Array.from(new Set([...w.unlockedGunSkins, gunSkinId]));
        engineRef.current?.setActiveGunSkinVisual(gunSkinId);
        void updateWalletSkinOrStats(u.uid, {
          diamonds: w.diamonds - def.cost,
          unlockedGunSkins: nextGuns,
          activeGunSkin: gunSkinId,
        }).catch(() => {});
        showToast(`${def.name} equipped!`);
        return;
      }
      if (w.coins < def.cost) return;
      const nextGuns = Array.from(new Set([...w.unlockedGunSkins, gunSkinId]));
      engineRef.current?.setActiveGunSkinVisual(gunSkinId);
      void updateWalletSkinOrStats(u.uid, {
        coins: w.coins - def.cost,
        unlockedGunSkins: nextGuns,
        activeGunSkin: gunSkinId,
      }).catch(() => {});
      return;
    }

    if (def.currency === 'diamonds') {
      setStoreTab(def.royaleOnly ? 'luck' : 'diamonds');
      return;
    }
    clearNewReward('gunSkins', gunSkinId);
    engineRef.current?.selectOrBuyGunSkin(gunSkinId);
  }, [clearNewReward, showToast]);

  const handleBuyOrEquipCharacter = useCallback((charId: string) => {
    const def = CHARACTERS.find((c) => c.id === charId);
    if (!def) return;
    const u = userRef.current;
    const w = walletRef.current;
    if (!u || !w) {
      if (def.diamondCost > 0) {
        void handleSignIn();
        return;
      }
      engineRef.current?.setActiveCharacterVisual(charId);
      return;
    }

    const owned = (w.unlockedCharacters ?? ['recruit']).includes(charId);
    if (owned) {
      clearNewReward('characters', charId);
      engineRef.current?.setActiveCharacterVisual(charId);
      void updateWalletSkinOrStats(u.uid, { activeCharacter: charId }).catch(() => {});
      showToast(`${def.name} active!`);
      return;
    }
    if (w.diamonds < def.diamondCost) {
      setLobbyModal(null);
      setStoreTab('diamonds');
      return;
    }
    const nextChars = Array.from(new Set([...(w.unlockedCharacters ?? ['recruit']), charId]));
    const nextSkins = Array.from(new Set([...w.unlockedSkins, def.defaultSkinId]));
    engineRef.current?.setActiveCharacterVisual(charId);
    engineRef.current?.setActiveSkinVisual(def.defaultSkinId);
    void updateWalletSkinOrStats(u.uid, {
      diamonds: w.diamonds - def.diamondCost,
      unlockedCharacters: nextChars,
      activeCharacter: charId,
      unlockedSkins: nextSkins,
      activeSkin: def.defaultSkinId,
    }).catch(() => {});
    showToast(`${def.name} unlocked!`);
  }, [clearNewReward, handleSignIn, showToast]);

  const handleBuyOrEquipPet = useCallback((petId: string) => {
    const def = PETS.find((p) => p.id === petId);
    if (!def) return;
    const u = userRef.current;
    const w = walletRef.current;
    if (!u || !w) {
      if (def.diamondCost > 0) {
        void handleSignIn();
        return;
      }
      engineRef.current?.setActivePetVisual(petId);
      return;
    }

    const owned = (w.unlockedPets ?? ['none']).includes(petId);
    if (owned) {
      clearNewReward('pets', petId);
      engineRef.current?.setActivePetVisual(petId);
      void updateWalletSkinOrStats(u.uid, { activePet: petId }).catch(() => {});
      showToast(`${def.name} equipped!`);
      return;
    }
    if (w.diamonds < def.diamondCost) {
      setLobbyModal(null);
      setStoreTab('diamonds');
      return;
    }
    const nextPets = Array.from(new Set([...(w.unlockedPets ?? ['none']), petId]));
    engineRef.current?.setActivePetVisual(petId);
    void updateWalletSkinOrStats(u.uid, {
      diamonds: w.diamonds - def.diamondCost,
      unlockedPets: nextPets,
      activePet: petId,
    }).catch(() => {});
    showToast(`${def.name} unlocked!`);
  }, [clearNewReward, handleSignIn, showToast]);

  const handleBuyBooyahPremium = useCallback(() => {
    const u = userRef.current;
    const w = walletRef.current;
    if (!u || !w) {
      void handleSignIn();
      return;
    }
    if (w.booyahPassPremium) return;
    if (w.diamonds < BOOYAH_PASS_PRICE_DIAMONDS) {
      setLobbyModal(null);
      setStoreTab('diamonds');
      return;
    }
    void updateWalletSkinOrStats(u.uid, {
      diamonds: w.diamonds - BOOYAH_PASS_PRICE_DIAMONDS,
      booyahPassPremium: true,
    }).then(() => showToast('Booyah Pass Premium unlocked!'));
  }, [handleSignIn, showToast]);

  const handleClaimBooyahTier = useCallback((tier: BooyahTierDef, track: 'free' | 'prem') => {
    const u = userRef.current;
    const w = walletRef.current;
    if (!u || !w) {
      void handleSignIn();
      return;
    }
    const claimKey = `${track === 'free' ? 'f' : 'p'}_${tier.tier}`;
    const claimed = w.booyahClaimedTiers ?? [];
    if (claimed.includes(claimKey)) return;

    const patch: Partial<WalletDoc> = {
      booyahClaimedTiers: Array.from(new Set([...claimed, claimKey])),
    };

    if (track === 'free') {
      patch.coins = w.coins + Math.min(450, tier.freeCoins);
    } else {
      if (!w.booyahPassPremium) return;
      if (tier.premKind === 'coins' && tier.premCoins) {
        patch.coins = w.coins + Math.min(450, tier.premCoins);
      } else if (tier.premKind === 'skin' && tier.premRefId) {
        patch.unlockedSkins = Array.from(new Set([...w.unlockedSkins, tier.premRefId]));
        patch.activeSkin = tier.premRefId;
        engineRef.current?.setActiveSkinVisual(tier.premRefId);
      } else if (tier.premKind === 'gunSkin' && tier.premRefId) {
        patch.unlockedGunSkins = Array.from(new Set([...w.unlockedGunSkins, tier.premRefId]));
        patch.activeGunSkin = tier.premRefId;
        engineRef.current?.setActiveGunSkinVisual(tier.premRefId);
      } else if (tier.premKind === 'pet' && tier.premRefId) {
        patch.unlockedPets = Array.from(new Set([...(w.unlockedPets ?? ['none']), tier.premRefId]));
        patch.activePet = tier.premRefId;
        engineRef.current?.setActivePetVisual(tier.premRefId);
      }
    }

    void updateWalletSkinOrStats(u.uid, patch).then(() => showToast(`Tier ${tier.tier} reward claimed!`));
  }, [handleSignIn, showToast]);

  const handleLuckSpinCommit = useCallback(async (item: LuckRoyaleItem, cost: number) => {
    const u = userRef.current;
    const w = walletRef.current;
    if (!u || !w) throw new Error('Pehle Google se Sign In karein.');
    if (w.diamonds < cost) throw new Error('Diamonds kam hain — Top-Up karein.');

    const patch: Partial<WalletDoc> = {
      diamonds: w.diamonds - cost,
      luckSpinCount: (w.luckSpinCount || 0) + 1,
      luckClaimedIds: Array.from(new Set([...(w.luckClaimedIds || []), item.id])),
    };

    if (item.kind === 'coins' && item.coins) {
      patch.coins = w.coins + Math.min(450, item.coins);
    } else if (item.kind === 'skin' && item.refId) {
      patch.unlockedSkins = Array.from(new Set([...w.unlockedSkins, item.refId]));
      patch.activeSkin = item.refId;
      engineRef.current?.setActiveSkinVisual(item.refId);
      markNewReward('skins', item.refId);
    } else if (item.kind === 'gunSkin' && item.refId) {
      patch.unlockedGunSkins = Array.from(new Set([...w.unlockedGunSkins, item.refId]));
      patch.activeGunSkin = item.refId;
      engineRef.current?.setActiveGunSkinVisual(item.refId);
      markNewReward('gunSkins', item.refId);
    } else if (item.kind === 'character' && item.refId) {
      const cDef = CHARACTERS.find((c) => c.id === item.refId);
      patch.unlockedCharacters = Array.from(new Set([...(w.unlockedCharacters ?? ['recruit']), item.refId]));
      patch.activeCharacter = item.refId;
      engineRef.current?.setActiveCharacterVisual(item.refId);
      markNewReward('characters', item.refId);
      if (cDef) {
        patch.unlockedSkins = Array.from(new Set([...w.unlockedSkins, cDef.defaultSkinId]));
        patch.activeSkin = cDef.defaultSkinId;
        engineRef.current?.setActiveSkinVisual(cDef.defaultSkinId);
      }
    } else if (item.kind === 'pet' && item.refId) {
      patch.unlockedPets = Array.from(new Set([...(w.unlockedPets ?? ['none']), item.refId]));
      patch.activePet = item.refId;
      engineRef.current?.setActivePetVisual(item.refId);
      markNewReward('pets', item.refId);
    }

    await updateWalletSkinOrStats(u.uid, patch);
    if (item.kind !== 'coins') {
      showToast(`NEW! ${item.label} — Red dot (●) Store/Vault me dekhein!`);
    }
  }, [markNewReward, showToast]);

  const handleLuckReset = useCallback(async () => {
    const u = userRef.current;
    if (!u) return;
    await updateWalletSkinOrStats(u.uid, { luckClaimedIds: [] });
  }, []);

  // Social Handlers
  const handleCreateGuild = useCallback(async (name: string, tag: string, motto: string) => {
    const u = userRef.current;
    if (!u) throw new Error('Pehle Google se Sign In karein.');
    const uName = u.displayName || u.email?.split('@')[0] || 'Leader';
    const gid = await createGuild(u.uid, uName, name, tag, motto);
    const createdGuild: GuildDoc = {
      id: gid,
      name: name.trim().slice(0, 24),
      tag: tag.trim().toUpperCase().slice(0, 6),
      motto: motto.trim().slice(0, 80) || 'Booyah Together!',
      ownerId: u.uid,
      ownerName: uName.slice(0, 32) || 'Leader',
      memberIds: [u.uid],
      level: 1,
    };
    setGuilds((prev) => (prev.some((g) => g.id === gid) ? prev : [createdGuild, ...prev]));
    setWallet((prev) => (prev ? { ...prev, guildId: gid } : prev));
    await updateWalletSkinOrStats(u.uid, { guildId: gid }).catch(() => {});
    showToast(`Guild [${tag.toUpperCase()}] created!`);
  }, [showToast]);

  const handleJoinGuild = useCallback(async (guildId: string) => {
    const u = userRef.current;
    if (!u) throw new Error('Pehle Google se Sign In karein.');
    await joinGuild(guildId, u.uid);
    setWallet((prev) => (prev ? { ...prev, guildId } : prev));
    await updateWalletSkinOrStats(u.uid, { guildId }).catch(() => {});
    showToast('Joined guild!');
  }, [showToast]);

  const handleCopyText = useCallback(
    (text: string, label: string) => {
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(text).catch(() => {});
      }
      showToast(`${label} copied!`);
    },
    [showToast]
  );

  const handleLikeProfile = useCallback(
    async (toId: string) => {
      const u = userRef.current;
      if (!u) return;
      try {
        await sendProfileLike(u.uid, toId);
        showToast('Like bhej diya!');
      } catch {
        showToast('Pehle se liked hai.');
      }
    },
    [showToast]
  );

  const handleCreateCustomRoom = useCallback(async (
    name: string,
    mapVariant: MapVariant,
    maxPlayers: number,
    _unlimitedGloo: boolean,
    matchFormat: CustomMatchFormat = 'br',
    guildId = '',
    password = ''
  ): Promise<CustomRoomDoc> => {
    const u = userRef.current;
    if (!u) throw new Error('Pehle Google se Sign In karein.');
    const uName = u.displayName || u.email?.split('@')[0] || 'Host';
    const created = await createCustomRoom(u.uid, uName, name, mapVariant, maxPlayers, true, matchFormat, guildId, password);
    setCustomRooms((prev) => (prev.some((r) => r.id === created.id) ? prev : [created, ...prev]));
    showToast(`Room #${created.code} ready! (∞ Gloo ON)`);
    if (guildId) {
      await setCustomRoomStatus(created.id, 'active').catch(() => {});
      setPlayMode('online');
      setOnlinePlayerTarget(Math.max(ONLINE_MIN_PLAYERS, created.maxPlayers));
      setLobbyModal(null);
      engineRef.current?.startMatch({
        desiredPlayers: created.maxPlayers,
        mapVariant,
        unlimitedGloo: true,
        matchFormat,
      });
    }
    return created;
  }, [showToast]);

  const handleCreateGuildCustom = useCallback(async (
    guildId: string,
    name: string,
    mapVariant: MapVariant,
    maxPlayers: number,
    _unlimitedGloo: boolean,
    matchFormat: CustomMatchFormat
  ) => {
    await handleCreateCustomRoom(name, mapVariant, maxPlayers, true, matchFormat, guildId, '');
  }, [handleCreateCustomRoom]);

  const handleLaunchCustomRoom = useCallback((room: CustomRoomDoc) => {
    const u = userRef.current;
    if (u) {
      void joinCustomRoom(room.id, u.uid).catch(() => {});
      if (room.hostId === u.uid) {
        void setCustomRoomStatus(room.id, 'active').catch(() => {});
      }
    }
    setCurrentRoomId(room.id);
    setPlayMode('online');
    setOnlinePlayerTarget(Math.max(ONLINE_MIN_PLAYERS, room.maxPlayers));
    setLobbyModal(null);
    engineRef.current?.startMatch({
      desiredPlayers: room.maxPlayers,
      mapVariant: room.mapVariant,
      unlimitedGloo: true,
      matchFormat: room.matchFormat,
    });
  }, []);

  const handleSendFriendRequest = useCallback(async (toId: string, toName: string) => {
    const u = userRef.current;
    if (!u) return;
    const fromName = u.displayName || u.email?.split('@')[0] || 'Player';
    await sendFriendRequest(u.uid, fromName, toId, toName);
    showToast(`Friend request sent to ${toName}`);
  }, [showToast]);

  const handleRespondFriendRequest = useCallback(async (reqId: string, status: 'accepted' | 'rejected') => {
    await respondFriendRequest(reqId, status);
    showToast(status === 'accepted' ? 'Friend added!' : 'Request dismissed');
  }, [showToast]);

  const handleInvitePlayer = useCallback(async (toId: string, inviteType: 'group' | 'match' = 'group') => {
    const u = userRef.current;
    if (!u) return;
    const fromName = u.displayName || u.email?.split('@')[0] || 'Player';
    const roomToShare = currentRoomIdRef.current || GLOBAL_ROOM_ID;
    await sendMatchInvite(u.uid, fromName, toId, roomToShare, desiredOnlineMap, { inviteType });
    showToast(inviteType === 'group' ? 'Squad invite sent!' : 'Match invite sent!');
  }, [desiredOnlineMap, showToast]);

  const handleAcceptInvite = useCallback((inv: MatchInviteDoc) => {
    void deleteMatchInvite(inv.id);
    if (inv.roomId) setCurrentRoomId(inv.roomId);
    setPlayMode('online');
    const isCustom = inv.inviteType === 'custom';
    setOnlinePlayerTarget(isCustom ? 2 : inv.mapVariant === 'india' ? 36 : 16);
    showToast(`Joined ${inv.fromName}'s room!`);
    engineRef.current?.startMatch({
      desiredPlayers: isCustom ? 2 : inv.mapVariant === 'india' ? 36 : 16,
      mapVariant: inv.mapVariant,
      unlimitedGloo: isCustom,
      matchFormat: isCustom ? '1v1' : 'br',
    });
  }, [showToast]);

  const handleSpectate = useCallback((userId: string, displayName: string) => {
    engineRef.current?.spectatePlayer(userId, displayName);
  }, []);

  const handleClaimLevelReward = useCallback((reward: LevelUpRewardDef) => {
    const u = userRef.current;
    const w = walletRef.current;
    if (!u || !w) {
      void handleSignIn();
      return;
    }
    const claimed = w.claimedLevelRewards ?? [];
    if (claimed.includes(reward.level)) return;

    const patch: Partial<WalletDoc> = {
      claimedLevelRewards: Array.from(new Set([...claimed, reward.level])),
    };
    if (reward.kind === 'coins' && reward.coins) {
      patch.coins = w.coins + Math.min(450, reward.coins);
    } else if (reward.kind === 'skin' && reward.refId) {
      patch.unlockedSkins = Array.from(new Set([...w.unlockedSkins, reward.refId]));
      patch.activeSkin = reward.refId;
      engineRef.current?.setActiveSkinVisual(reward.refId);
    } else if (reward.kind === 'gunSkin' && reward.refId) {
      patch.unlockedGunSkins = Array.from(new Set([...w.unlockedGunSkins, reward.refId]));
      patch.activeGunSkin = reward.refId;
      engineRef.current?.setActiveGunSkinVisual(reward.refId);
    }
    void updateWalletSkinOrStats(u.uid, patch).then(() => showToast(`Lv.${reward.level} reward claimed!`));
  }, [handleSignIn, showToast]);

  const handleClaimDailyVip = useCallback(async () => {
    const u = userRef.current;
    const w = walletRef.current;
    if (!u || !w || !w.membershipActive) return;
    await claimDailyMembershipDiamonds(u.uid, w.diamonds);
    showToast('VIP Daily +60 Diamonds claimed!');
  }, [showToast]);

  const handleSaveInstagram = useCallback(async (handle: string) => {
    const u = userRef.current;
    const w = walletRef.current;
    if (!u || !w || !w.membershipActive) throw new Error('VIP Membership active hona zaroori hai.');
    const cleaned = handle.replace(/^@+/, '').replace(/[^a-zA-Z0-9._]/g, '').slice(0, 30);
    if (cleaned.length < 2) throw new Error('Valid Instagram handle daalein.');
    await saveVipInstagramHandle(u.uid, cleaned);
    await publishPublicProfile({
      userId: u.uid,
      shortUid: getShortUid(u.uid),
      displayName: u.displayName || u.email?.split('@')[0] || 'Player',
      level: w.level ?? 1,
      activeSkin: w.activeSkin || 'ranger',
      activeCharacter: w.activeCharacter ?? 'recruit',
      guildName: '',
      vipActive: true,
      instagramHandle: cleaned,
    });
    showToast(`@${cleaned} promoted on VIP Wall!`);
  }, [showToast]);

  const handleGoldSpinCommit = useCallback(async (item: GoldRoyaleItem, cost: number) => {
    const u = userRef.current;
    const w = walletRef.current;
    if (!u || !w) {
      engineRef.current?.syncStatsFromCloud(
        Math.max(0, (snapRef.current?.coins ?? 0) - cost + (item.kind === 'coins' ? item.coins ?? 0 : 0)),
        snapRef.current?.wins ?? 0,
        snapRef.current?.bestKills ?? 0,
        snapRef.current?.unlockedSkins ?? ['ranger'],
        snapRef.current?.activeSkin ?? 'ranger',
        snapRef.current?.unlockedGunSkins ?? ['default'],
        snapRef.current?.activeGunSkin ?? 'default'
      );
      if (item.kind === 'skin' && item.refId) {
        markNewReward('skins', item.refId);
      } else if (item.kind === 'gunSkin' && item.refId) {
        markNewReward('gunSkins', item.refId);
      }
      showToast(
        item.kind === 'coins'
          ? `Won: ${item.label}!`
          : `NEW! ${item.label} — Skins tab me red dot (●) dekhein!`
      );
      return;
    }
    if (w.coins < cost) throw new Error('Coins kam hain!');
    const nextCoins = w.coins - cost + (item.kind === 'coins' ? Math.min(450, item.coins ?? 0) : 0);
    const patch: Partial<WalletDoc> = { coins: Math.max(0, nextCoins) };
    if (item.kind === 'skin' && item.refId) {
      patch.unlockedSkins = Array.from(new Set([...w.unlockedSkins, item.refId]));
      patch.activeSkin = item.refId;
      engineRef.current?.setActiveSkinVisual(item.refId);
      markNewReward('skins', item.refId);
    } else if (item.kind === 'gunSkin' && item.refId) {
      patch.unlockedGunSkins = Array.from(new Set([...w.unlockedGunSkins, item.refId]));
      patch.activeGunSkin = item.refId;
      engineRef.current?.setActiveGunSkinVisual(item.refId);
      markNewReward('gunSkins', item.refId);
    }
    await updateWalletSkinOrStats(u.uid, patch);
    showToast(
      item.kind === 'coins'
        ? `Gold Royale: ${item.label}!`
        : `NEW! ${item.label} — Skins tab me red dot (●) dekhein!`
    );
  }, [markNewReward, showToast]);

  const handleMinimapReady = useCallback((c: HTMLCanvasElement | null) => {
    engineRef.current?.setMinimapCanvas(c);
  }, []);

  const handleFullMapReady = useCallback((c: HTMLCanvasElement | null) => {
    engineRef.current?.setFullMapCanvas(c);
  }, []);

  const handleMove = useCallback((x: number, y: number) => engineRef.current?.setTouchMove(x, y), []);
  const handleLook = useCallback((dx: number, dy: number) => engineRef.current?.addTouchLook(dx, dy), []);
  const handleFire = useCallback((f: boolean) => engineRef.current?.setTouchFiring(f), []);
  const handleJump = useCallback(() => engineRef.current?.triggerJump(), []);
  const handleToggleSprint = useCallback(() => engineRef.current?.toggleSprint(), []);
  const handleToggleCrouch = useCallback(() => engineRef.current?.toggleCrouch(), []);
  const handleEmote = useCallback((emoteId: Exclude<EmoteId, 'none'>) => engineRef.current?.triggerEmote(emoteId), []);
  const handleReload = useCallback(() => engineRef.current?.triggerReload(), []);
  const handleHeal = useCallback(() => engineRef.current?.triggerHeal(), []);
  const handleGlooWall = useCallback(() => engineRef.current?.triggerGlooWall(), []);
  const handleActiveSkill = useCallback(() => engineRef.current?.triggerActiveSkill(), []);
  const handleToggleAds = useCallback(() => engineRef.current?.toggleAds(), []);
  const handleOpenVending = useCallback(() => setVendingOpen(true), []);
  const handleRevive = useCallback(() => engineRef.current?.reviveNearbyTeammate(), []);
  const handleStopSpectating = useCallback(() => engineRef.current?.stopSpectating(), []);

  const isAdmin = isUserAdmin(user);
  const pendingCount = adminOrders.filter((o) => o.status === 'pending').length;
  const displayCoins = wallet ? wallet.coins : snap?.coins ?? 0;
  const displayDiamonds = wallet ? wallet.diamonds : 0;
  const displayWins = wallet ? wallet.wins : snap?.wins ?? 0;
  const displayXp = wallet ? wallet.xp ?? 0 : snap?.xp ?? 0;
  const levelInfo = getLevelFromXp(displayXp);
  const rankInfo = getRankFromLevel(levelInfo.level);
  const displaySkins = wallet ? wallet.unlockedSkins : snap?.unlockedSkins ?? ['ranger'];
  const displayActiveSkin = wallet ? wallet.activeSkin : snap?.activeSkin ?? 'ranger';
  const displayGunSkins = wallet ? wallet.unlockedGunSkins : snap?.unlockedGunSkins ?? ['default'];
  const displayActiveGunSkin = wallet ? wallet.activeGunSkin : snap?.activeGunSkin ?? 'default';
  const displayCharacters = wallet ? wallet.unlockedCharacters ?? ['recruit'] : snap?.unlockedCharacters ?? ['recruit'];
  const displayActiveChar = wallet ? wallet.activeCharacter ?? 'recruit' : snap?.activeCharacter ?? 'recruit';
  const displayPets = wallet ? wallet.unlockedPets ?? ['none'] : snap?.unlockedPets ?? ['none'];
  const displayActivePet = wallet ? wallet.activePet ?? 'none' : snap?.activePet ?? 'none';
  const activeCharDef = CHARACTERS.find((c) => c.id === displayActiveChar) ?? CHARACTERS[0];
  const activePetDef = PETS.find((p) => p.id === displayActivePet) ?? PETS[0];
  const vipCreators = profiles
    .filter((p) => Boolean(p.instagramHandle && p.instagramHandle.trim().length >= 2))
    .map((p) => ({
      userId: p.userId,
      displayName: p.displayName,
      instagramHandle: p.instagramHandle || '',
      vipActive: p.vipActive,
    }));

  const isHudPhase =
    snap &&
    (snap.phase === 'warmup' ||
      snap.phase === 'plane' ||
      snap.phase === 'skydive' ||
      snap.phase === 'playing' ||
      snap.phase === 'paused' ||
      snap.phase === 'spectating');

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#2980b9]">
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {!introDone && <GameIntroOverlay onEnterLobby={() => setIntroDone(true)} />}

      {introDone && !authLoading && !user && !guestMode && (
        <AuthGateModal
          authError={authError}
          onGoogleSignIn={handleSignIn}
          onContinueAsGuest={() => {
            setAuthError(null);
            setGuestMode(true);
            showToast('Guest mode — Lobby se kabhi bhi Google Sign-In kar sakte ho!');
          }}
        />
      )}

      <RotateOverlay />

      {toast && (
        <div className="modal-pop pointer-events-none fixed left-1/2 top-14 z-50 -translate-x-1/2 rounded-xl border-2 border-[#facc15] bg-[#0f172a]/95 px-4 py-1.5 text-xs font-black text-[#fef08a] shadow-lg">
          {toast}
        </div>
      )}

      {/* FREE FIRE-STYLE LOBBY */}
      {snap?.phase === 'lobby' && (
        <div className="ls-lobby pointer-events-none fixed inset-0 z-20 flex flex-col justify-between gap-1 overflow-hidden p-2.5 sm:p-4">
          {/* TOP BAR: Single clean non-wrapping row on mobile landscape */}
          <div className="ls-top-bar flex shrink-0 flex-nowrap items-center justify-between gap-1.5 overflow-x-auto">
            {/* Profile / Level Card (Tap to open Level-Up Rewards!) */}
            <div className="ls-profile-card pointer-events-auto flex shrink-0 min-w-0 items-center gap-1.5 rounded-2xl border-2 border-[#182230] bg-[#0f172a]/90 px-2 py-1 text-white shadow-[0_3px_0_rgba(15,23,42,0.35)]">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setLobbyModal('levelup')}
                  className="flex cursor-pointer items-center gap-1.5 text-left"
                  title="Open Level-Up Rewards"
                >
                  <div
                    className="ls-avatar flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#facc15] text-xs font-black text-white shadow"
                    style={{ backgroundColor: activeCharDef.auraHex }}
                  >
                    {activeCharDef.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-[74px]">
                    <div className="flex items-center gap-1">
                      <span className="font-display max-w-[72px] truncate text-xs font-bold leading-none sm:text-sm">
                        {user ? user.displayName?.split(' ')[0] || 'Hero' : 'Guest'}
                      </span>
                      {wallet?.membershipActive && (
                        <span className="rounded bg-[#9333ea] px-1 py-0.5 text-[7px] font-black text-[#fef08a] uppercase">
                          VIP
                        </span>
                      )}
                      <span
                        className="rounded px-1 py-0.5 text-[7px] font-black text-[#0f172a] uppercase"
                        style={{ backgroundColor: rankInfo.color }}
                      >
                        {rankInfo.name}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1">
                      <span className="text-[9px] font-black text-[#facc15]">Lv.{levelInfo.level}</span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/20">
                        <div
                          className="h-full bg-gradient-to-r from-[#facc15] to-[#f97316]"
                          style={{ width: `${Math.min(100, (levelInfo.intoLevel / levelInfo.nextReq) * 100)}%` }}
                        />
                      </div>
                      <span className="hidden text-[8px] font-bold text-white/65 md:inline">{displayXp} XP</span>
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setShowProfile(true)}
                  className="flex cursor-pointer items-center gap-1 rounded-lg border border-[#38bdf8]/50 bg-[#0c4a6e]/80 px-1.5 py-1 text-[9px] font-black text-[#7dd3fc] hover:bg-[#0284c7] hover:text-white"
                  title="Open Profile, Copy UID & Add Friends"
                >
                  <span>UID {user ? getShortUid(user.uid) : getShortUid(snap?.phase ?? 'guest')}</span>
                  <Copy className="h-2.5 w-2.5" />
                </button>
              </div>
              {!user && (
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  className="font-display ml-1 flex cursor-pointer items-center gap-1 rounded-lg bg-[#22c55e] px-2 py-1 text-[10px] font-black text-[#0f172a]"
                >
                  <LogIn className="h-3 w-3" /> Login
                </button>
              )}
            </div>

            {/* Center Brand Badge: AGNI ROYALE + Winter Accent */}
            <div className="ls-brand-top pointer-events-auto hidden items-center gap-2 rounded-2xl border-2 border-[#facc15]/80 bg-[#0f172a]/85 px-2.5 py-1 text-white shadow-lg lg:flex">
              <img
                src="/agni-logo.png"
                alt="Agni Royale"
                className="h-7 w-7 rounded-lg border border-[#facc15] object-cover"
              />
              <div className="leading-none">
                <div className="flex items-center gap-1.5">
                  <span className="font-display text-xs font-black tracking-wider text-[#facc15]">AGNI ROYALE</span>
                  <span className="flex items-center gap-0.5 rounded bg-[#0c4a6e] px-1 py-0.5 text-[7px] font-black text-[#bae6fd]">
                    <Snowflake className="h-2 w-2" /> WINTER
                  </span>
                </div>
                <div className="text-[8px] font-bold text-white/80">By Anurag · @itsanurag___07</div>
              </div>
            </div>

            {/* Right Top Bar: Currency + Admin + Fullscreen + Settings + PWA Install */}
            <div className="pointer-events-auto flex shrink-0 items-center justify-end gap-1">
              <div className="flex items-center gap-1.5 rounded-xl border-2 border-[#182230] bg-[#0f172a]/90 px-2 py-1 text-white shadow-[0_3px_0_rgba(15,23,42,0.3)] sm:gap-2.5 sm:px-2.5 sm:py-1.5">
                <div className="flex items-center gap-1" title="Booyah Wins">
                  <Trophy className="h-3 w-3 text-[#facc15] sm:h-3.5 sm:w-3.5" />
                  <span className="font-display tabular-nums text-[11px] font-bold sm:text-xs">{displayWins}</span>
                </div>
                <div className="h-3 w-[1.5px] bg-white/25" />
                <div className="flex items-center gap-1" title="Coins">
                  <span className="h-2.5 w-2.5 rounded-full border border-[#92400e] bg-[#facc15] sm:h-3 sm:w-3" />
                  <span className="font-display tabular-nums text-[11px] font-bold sm:text-xs">{displayCoins}</span>
                </div>
                <div className="h-3 w-[1.5px] bg-white/25" />
                <button
                  type="button"
                  onClick={() => setStoreTab('diamonds')}
                  className="flex cursor-pointer items-center gap-0.5 text-[#7dd3fc] hover:text-white"
                  title="Top-Up Diamonds"
                >
                  <Gem className="h-3 w-3 text-[#38bdf8] sm:h-3.5 sm:w-3.5" />
                  <span className="font-display tabular-nums text-[11px] font-bold sm:text-xs">{displayDiamonds}</span>
                  <span className="ml-0.5 rounded bg-[#0284c7] px-1 text-[8px] font-black text-white">+</span>
                </button>
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowAdmin(true)}
                  className="font-display relative flex cursor-pointer items-center gap-1 rounded-xl border-2 border-[#182230] bg-[#facc15] px-2 py-1 text-[10px] font-bold text-[#0f172a] shadow-[0_3px_0_rgba(15,23,42,0.3)] sm:px-2.5 sm:py-1.5 sm:text-xs"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Admin</span>
                  {pendingCount > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full border-2 border-[#182230] bg-[#ef4444] px-1 text-[9px] font-black text-white">
                      {pendingCount}
                    </span>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={handleToggleMic}
                className={`flex h-7 cursor-pointer items-center gap-1 rounded-xl border-2 border-[#182230] px-1.5 text-[9px] font-black shadow-[0_3px_0_rgba(15,23,42,0.3)] sm:h-8 sm:px-2 ${
                  voiceStatus.micActive && !voiceStatus.micMuted
                    ? voiceStatus.localSpeaking
                      ? 'bg-[#22c55e] text-[#0f172a] ring-2 ring-[#fef08a]'
                      : 'bg-[#16a34a] text-white'
                    : 'bg-[#0f172a]/90 text-white/85'
                }`}
                title="Real Voice Chat (MIC)"
              >
                {voiceStatus.micActive && !voiceStatus.micMuted ? (
                  <Mic className="h-3.5 w-3.5" />
                ) : (
                  <MicOff className="h-3.5 w-3.5 text-[#fca5a5]" />
                )}
                <span className="hidden sm:inline">MIC</span>
              </button>

              {playMode === 'online' && !voiceStatus.micActive && (
                <button
                  type="button"
                  onClick={() => {
                    setMicHelpReason(null);
                    setShowMicHelp(true);
                  }}
                  className="flex h-7 cursor-pointer items-center gap-1 rounded-xl border-2 border-[#182230] bg-[#166534] px-1.5 text-[9px] font-black text-[#bbf7d0] shadow-[0_3px_0_rgba(15,23,42,0.3)] sm:h-8 sm:px-2"
                  title="Mic Permission Kaise Allow Karein?"
                >
                  <span>Mic?</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(true)}
                className="flex h-7 cursor-pointer items-center gap-1 rounded-xl border-2 border-[#182230] bg-[#facc15] px-1.5 text-[9px] font-black text-[#0f172a] shadow-[0_3px_0_rgba(15,23,42,0.3)] sm:h-8 sm:px-2"
                title="Controls Guide (Kaise Khelein?)"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">GUIDE</span>
              </button>

              <button
                type="button"
                onClick={() => void handleToggleFullscreen()}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-xl border-2 border-[#182230] bg-[#0284c7] text-white shadow-[0_3px_0_rgba(15,23,42,0.3)] hover:bg-[#0369a1] sm:h-8 sm:w-8"
                title={isFullscreen ? 'Exit Fullscreen' : 'Play Fullscreen'}
              >
                {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => setLobbyModal('settings')}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-xl border-2 border-[#182230] bg-[#0f172a]/90 text-white shadow-[0_3px_0_rgba(15,23,42,0.3)] hover:bg-[#1e293b] sm:h-8 sm:w-8"
                title="Settings"
              >
                <Settings className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>

              <PWAInstallButton />
            </div>
          </div>

          {authError && (
            <div className="pointer-events-auto shrink-0 self-center rounded-xl border-2 border-[#182230] bg-[#fee2e2] px-3 py-0.5 text-[10px] font-bold text-[#991b1b]">
              {authError}
            </div>
          )}

          {/* MIDDLE ROW: Compact 2-col Nav Grid on short landscape + Right Squad Sidebar */}
          <div className="flex min-h-0 flex-1 items-center justify-between gap-2 overflow-hidden py-0.5">
            {/* Left Vertical / 2-Col Compact Free Fire Menu */}
            <nav className="ls-nav-grid pointer-events-auto flex max-h-full flex-col gap-1 overflow-y-auto px-1 pt-1">
              {[
                {
                  label: 'STORE',
                  icon: Store,
                  color: 'bg-[#38bdf8] text-[#0f172a]',
                  dot: newRewards.skins.length > 0 || newRewards.gunSkins.length > 0,
                  onClick: () => setStoreTab(newRewards.skins.length > 0 || newRewards.gunSkins.length > 0 ? 'skins' : 'diamonds'),
                },
                { label: 'VIP ₹899', icon: Gem, color: 'bg-[#9333ea] text-[#fef08a]', dot: false, onClick: () => setStoreTab('membership') },
                {
                  label: 'ROYALE',
                  icon: Crown,
                  color: 'bg-gradient-to-r from-[#facc15] to-[#fb923c] text-[#0f172a]',
                  dot:
                    newRewards.skins.length > 0 ||
                    newRewards.gunSkins.length > 0 ||
                    newRewards.characters.length > 0 ||
                    newRewards.pets.length > 0,
                  onClick: () => setStoreTab('luck'),
                },
                { label: 'LEVEL UP', icon: Sparkles, color: 'bg-[#16a34a] text-white', dot: false, onClick: () => setLobbyModal('levelup') },
                { label: 'BOOYAH', icon: Award, color: 'bg-[#ef4444] text-[#fef08a]', dot: false, onClick: () => setLobbyModal('booyah') },
                {
                  label: 'CHAR',
                  icon: UserIcon,
                  color: 'bg-[#22c55e] text-[#0f172a]',
                  dot: newRewards.characters.length > 0,
                  onClick: () => {
                    clearNewCategory('characters');
                    setLobbyModal('characters');
                  },
                },
                {
                  label: 'PET',
                  icon: PawPrint,
                  color: 'bg-[#a855f7] text-white',
                  dot: newRewards.pets.length > 0,
                  onClick: () => {
                    clearNewCategory('pets');
                    setLobbyModal('pets');
                  },
                },
                { label: 'GUILD', icon: Users, color: 'bg-[#0f172a]/90 text-[#facc15]', dot: false, onClick: () => setLobbyModal('guild') },
                { label: 'CUSTOM', icon: Swords, color: 'bg-[#0f172a]/90 text-[#38bdf8]', dot: false, onClick: () => setLobbyModal('custom') },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={item.onClick}
                    className={`ls-nav-btn font-display relative flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#182230] px-2.5 py-1.5 text-[11px] font-black tracking-wide shadow-[0_2px_0_rgba(15,23,42,0.38)] transition-transform hover:translate-x-0.5 active:scale-95 sm:w-[138px] sm:px-3.5 sm:py-2 sm:text-xs ${item.color}`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="ls-nav-label hidden sm:inline">{item.label}</span>
                    {item.dot && (
                      <span
                        className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-[#ef4444] ring-2 ring-white shadow-sm"
                        aria-label="New reward"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Right Sidebar: Squad, UID Search, Likes, Requests, Group Invites (Online Mode) */}
            {playMode === 'online' ? (
              <div className="pointer-events-auto flex max-h-full flex-col items-end gap-1 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => setShowSquadPanel((p) => !p)}
                  className="cursor-pointer rounded-lg border border-[#facc15]/60 bg-[#0f172a]/90 px-2 py-0.5 text-[9px] font-black text-[#facc15] lg:hidden"
                >
                  {showSquadPanel ? 'Hide Squad' : 'Squad / UID'}
                </button>
                <div className={showSquadPanel ? 'block' : 'hidden lg:block'}>
                  <FriendsSidebar
                    user={user}
                    profiles={profiles}
                    likes={profileLikes}
                    onlinePlayers={onlinePlayers}
                    requests={friendRequests}
                    invites={matchInvites}
                    speakingUserIds={voiceStatus.speakingUserIds}
                    currentRoomId={currentRoomId}
                    onSearchByUid={findProfileByShortUid}
                    onSendFriendRequest={(toId, toName) => void handleSendFriendRequest(toId, toName)}
                    onRespondRequest={(reqId, st) => void handleRespondFriendRequest(reqId, st)}
                    onInvitePlayer={(toId, inviteType) => void handleInvitePlayer(toId, inviteType)}
                    onAcceptInvite={handleAcceptInvite}
                    onDismissInvite={(invId) => void deleteMatchInvite(invId)}
                    onLikeProfile={(toId) => void handleLikeProfile(toId)}
                    onCopyText={handleCopyText}
                    onSpectate={handleSpectate}
                  />
                </div>
              </div>
            ) : (
              <div className="hidden lg:block" />
            )}
          </div>

          {/* BOTTOM BAR: Always pinned inside viewport! */}
          <div className="pointer-events-auto flex shrink-0 items-end justify-between gap-2">
            {/* Quick Loadout Info + Compact Brand Chip */}
            <div className="flex items-center gap-1.5">
              <div className="ls-brand-mini hidden items-center gap-1.5 rounded-xl border border-[#facc15]/70 bg-[#0f172a]/85 px-2 py-1 text-white">
                <img src="/agni-logo.png" alt="Agni Royale" className="h-5 w-5 rounded border border-[#facc15] object-cover" />
                <div className="leading-none">
                  <div className="font-display text-[9px] font-black text-[#facc15]">AGNI ROYALE</div>
                  <div className="text-[7px] font-bold text-white/75">@itsanurag___07</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStoreTab('skins')}
                className="font-display relative flex cursor-pointer items-center gap-1 rounded-xl border-2 border-[#182230] bg-[#fffaf0]/95 px-3 py-1.5 text-[11px] font-bold text-[#0f172a] shadow-[0_3px_0_rgba(15,23,42,0.3)] sm:px-3.5 sm:py-2 sm:text-xs"
              >
                <Shirt className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> Vault
                {(newRewards.skins.length > 0 || newRewards.gunSkins.length > 0) && (
                  <span
                    className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-[#ef4444] ring-2 ring-white shadow-sm"
                    aria-label="New items in Vault"
                  />
                )}
              </button>
              <button
                type="button"
                onClick={() => setLobbyModal('characters')}
                className="hidden cursor-pointer items-center gap-1 rounded-xl border-2 border-[#182230] bg-[#0f172a]/85 px-2.5 py-1.5 text-[10px] font-black text-[#4ade80] lg:flex"
              >
                <Sparkles className="h-3 w-3" /> {activeCharDef.name} · {activeCharDef.skillName}
              </button>
              {activePetDef.id !== 'none' && (
                <button
                  type="button"
                  onClick={() => setLobbyModal('pets')}
                  className="hidden cursor-pointer items-center gap-1 rounded-xl border-2 border-[#182230] bg-[#0f172a]/85 px-2.5 py-1.5 text-[10px] font-black text-[#c084fc] xl:flex"
                >
                  <PawPrint className="h-3 w-3" /> {activePetDef.name}
                </button>
              )}
            </div>

            {/* Right Controls: Offline/Online + Dynamic 10-40 Player Scaling + START */}
            <div className="flex items-end justify-end gap-1.5 sm:gap-2">
              {playMode === 'online' && (
                <div className="flex flex-col gap-0.5 rounded-xl border-2 border-[#182230] bg-[#0f172a]/90 px-2.5 py-1 text-white shadow-[0_3px_0_rgba(15,23,42,0.3)]">
                  <div className="flex items-center justify-between gap-2 text-[9px] font-black">
                    <span className="flex items-center gap-0.5 text-[#facc15]">
                      <MapPin className="h-2.5 w-2.5" />
                      {desiredOnlineMap === 'india' ? 'INDIA 28' : 'NORMAL'}
                    </span>
                    <span className="text-[#38bdf8]">{onlinePlayerTarget}P</span>
                  </div>
                  <input
                    type="range"
                    min={ONLINE_MIN_PLAYERS}
                    max={ONLINE_MAX_PLAYERS}
                    step={2}
                    value={onlinePlayerTarget}
                    onChange={(e) => setOnlinePlayerTarget(Number(e.target.value))}
                    className="h-1.5 w-[105px] cursor-pointer accent-[#22c55e] sm:w-[150px]"
                    title="Online Players (10–24 Normal, 25–40 India Map)"
                  />
                </div>
              )}

              {/* Offline / Online Toggle */}
              <div className="flex overflow-hidden rounded-xl border-2 border-[#182230] bg-[#0f172a]/90 p-0.5 text-white shadow-[0_3px_0_rgba(15,23,42,0.3)]">
                <button
                  type="button"
                  onClick={() => void handleSelectMode('offline')}
                  className={`font-display flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold sm:px-3 sm:py-1.5 sm:text-xs ${
                    playMode === 'offline' ? 'bg-[#facc15] text-[#0f172a]' : 'text-white/75'
                  }`}
                >
                  <WifiOff className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> Offline
                </button>
                <button
                  type="button"
                  onClick={() => void handleSelectMode('online')}
                  className={`font-display flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold sm:px-3 sm:py-1.5 sm:text-xs ${
                    playMode === 'online' ? 'bg-[#22c55e] text-[#0f172a]' : 'text-white/75'
                  }`}
                >
                  <Globe className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> Online
                </button>
              </div>

              <button
                type="button"
                onClick={handleStartMatch}
                className="ls-start-btn font-display flex cursor-pointer items-center gap-1.5 rounded-2xl border-[3px] border-[#182230] bg-[#facc15] px-6 py-1.5 text-lg font-bold tracking-wider text-[#0f172a] shadow-[0_5px_0_rgba(15,23,42,0.4)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 sm:px-10 sm:py-2.5 sm:text-3xl"
              >
                <Play className="h-4 w-4 fill-current sm:h-7 sm:w-7" />
                START
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Active Gameplay HUD */}
      {isHudPhase && snap && (
        <Hud
          snap={snap}
          voiceStatus={voiceStatus}
          onToggleMic={handleToggleMic}
          onToggleSpeaker={handleToggleSpeaker}
          onOpenGuide={() => setShowGuide(true)}
          onMinimapReady={handleMinimapReady}
          onFullMapReady={handleFullMapReady}
          onTogglePause={() => engineRef.current?.togglePause()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onJumpPlane={() => engineRef.current?.ejectFromPlane()}
          onSelectSlot={(idx) => engineRef.current?.selectSlot(idx)}
          onHeal={handleHeal}
          onReload={handleReload}
          onGlooWall={handleGlooWall}
          onActiveSkill={handleActiveSkill}
          onOpenVending={handleOpenVending}
          onRevive={handleRevive}
          onEmote={handleEmote}
          onStopSpectating={handleStopSpectating}
          onSkipWarmup={() => engineRef.current?.skipWarmup()}
          onOpenMicHelp={() => {
            setMicHelpReason(null);
            setShowMicHelp(true);
          }}
        />
      )}

      {/* Touch Controls */}
      {snap && snap.isTouchDevice && (
        <TouchControls
          phase={snap.phase}
          medkits={snap.medkits}
          glooWalls={snap.glooWalls}
          unlimitedGloo={snap.unlimitedGloo}
          skillCooldown={snap.skillCooldown}
          skillActiveTimer={snap.skillActiveTimer}
          parachuteOpen={snap.parachuteOpen}
          ads={snap.ads}
          sprinting={snap.sprinting}
          crouching={snap.crouching}
          nearbyVendingName={snap.nearbyVendingName}
          nearbyReviveName={snap.nearbyReviveName}
          onMove={handleMove}
          onLook={handleLook}
          onFire={handleFire}
          onJump={handleJump}
          onToggleSprint={handleToggleSprint}
          onToggleCrouch={handleToggleCrouch}
          onReload={handleReload}
          onHeal={handleHeal}
          onGlooWall={handleGlooWall}
          onActiveSkill={handleActiveSkill}
          onToggleAds={handleToggleAds}
          onOpenVending={handleOpenVending}
          onRevive={handleRevive}
          onEmote={handleEmote}
        />
      )}

      {/* Pause Modal */}
      {snap?.phase === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0f172a]/60 p-4">
          <div className="modal-pop flex w-full max-w-xs flex-col items-center rounded-3xl border-[3px] border-[#182230] bg-[#fffaf0] p-6 text-center shadow-[0_10px_0_rgba(15,23,42,0.35)]">
            <h2 className="font-display text-3xl font-bold text-[#0f172a]">Paused</h2>
            <p className="mt-1 text-xs font-bold text-[#64748b]">
              Alive: {snap.aliveCount} · Kills: {snap.kills} · {snap.regionName}
            </p>
            <div className="mt-5 flex w-full flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="font-display w-full cursor-pointer rounded-2xl border-2 border-[#182230] bg-[#ff6b2b] py-2.5 text-lg font-bold text-white shadow-[0_4px_0_rgba(15,23,42,0.28)]"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToLobby()}
                className="font-display w-full cursor-pointer rounded-2xl border-2 border-[#182230] bg-white py-2 text-base font-bold text-[#0f172a]"
              >
                Back to Lobby
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BGMI / Free Fire MAX Heroic Squad MVP Results Card */}
      {snap?.summary && (snap.phase === 'victory' || snap.phase === 'eliminated') && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#020617]/75 p-3">
          <div
            className={`modal-pop relative flex w-full max-w-md flex-col items-center overflow-hidden rounded-3xl border-2 p-4 text-center text-white sm:p-5 ${
              snap.summary.isVictory
                ? 'mvp-card-victory border-[#facc15]'
                : 'mvp-card border-[#475569]'
            }`}
          >
            {/* Top light sweep strip */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-[#facc15] to-transparent" />

            <div className="flex w-full items-center justify-between gap-2">
              <div
                className={`rounded-xl border px-3 py-0.5 text-[10px] font-black tracking-widest uppercase ${
                  snap.summary.isVictory
                    ? 'border-[#fde047] bg-[#facc15] text-[#0f172a]'
                    : 'border-white/20 bg-white/10 text-white'
                }`}
              >
                #{snap.summary.rank} / {snap.summary.totalPlayers} · {snap.summary.mapVariant === 'india' ? 'INDIA 28' : 'NORMAL'}
              </div>
              <div className="text-[10px] font-bold tracking-wider text-white/60 uppercase">
                {snap.summary.survivalSec}s · {snap.summary.mode}
              </div>
            </div>

            <div className="mt-2 flex items-center justify-center gap-2">
              {snap.summary.isVictory ? (
                <Crown className="crown-anim h-7 w-7 text-[#facc15] drop-shadow-[0_0_12px_rgba(250,204,21,0.75)] sm:h-8 sm:w-8" />
              ) : (
                <Trophy className="h-6 w-6 text-[#94a3b8]" />
              )}
              <h2
                className={`font-display text-3xl font-black tracking-wider sm:text-4xl ${
                  snap.summary.isVictory
                    ? 'bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#d97706] bg-clip-text text-transparent'
                    : 'text-white'
                }`}
              >
                {snap.summary.isVictory ? 'BOOYAH!' : 'ELIMINATED'}
              </h2>
            </div>

            {/* Side-by-Side Squad MVP Cards (YOU + ROHAN) */}
            <div className={`mt-3 grid w-full gap-2 ${snap.summary.allyName ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {/* YOU (MVP) */}
              <div className="relative overflow-hidden rounded-2xl border border-[#facc15]/60 bg-gradient-to-b from-[#1e293b]/95 to-[#0f172a]/95 p-2.5 text-left">
                <div className="flex items-center justify-between">
                  <span className="font-display text-xs font-black text-[#fde047]">YOU</span>
                  <span className="rounded bg-[#facc15] px-1.5 py-0.5 text-[8px] font-black text-[#0f172a]">MVP</span>
                </div>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  <div>
                    <div className="text-[8px] font-bold text-white/50 uppercase">Kills</div>
                    <div className="font-display tabular-nums text-lg font-black text-[#fb923c]">{snap.summary.kills}</div>
                  </div>
                  <div>
                    <div className="text-[8px] font-bold text-white/50 uppercase">Damage</div>
                    <div className="font-display tabular-nums text-lg font-black text-white">{snap.summary.damage}</div>
                  </div>
                  <div>
                    <div className="text-[8px] font-bold text-white/50 uppercase">Headshots</div>
                    <div className="font-display tabular-nums text-sm font-black text-[#facc15]">{snap.summary.headshots}</div>
                  </div>
                  <div>
                    <div className="text-[8px] font-bold text-white/50 uppercase">Streak</div>
                    <div className="font-display tabular-nums text-sm font-black text-[#38bdf8]">{snap.summary.bestStreak}×</div>
                  </div>
                </div>
              </div>

              {/* Offline Teammate Card (ROHAN) */}
              {snap.summary.allyName && (
                <div className="relative overflow-hidden rounded-2xl border border-[#22c55e]/55 bg-gradient-to-b from-[#052e16]/85 to-[#0f172a]/95 p-2.5 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-xs font-black text-[#4ade80]">★ {snap.summary.allyName}</span>
                    <span className="rounded bg-[#16a34a] px-1.5 py-0.5 text-[8px] font-black text-white">ALLY</span>
                  </div>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                    <div>
                      <div className="text-[8px] font-bold text-white/50 uppercase">Kills</div>
                      <div className="font-display tabular-nums text-lg font-black text-[#4ade80]">{snap.summary.allyKills}</div>
                    </div>
                    <div>
                      <div className="text-[8px] font-bold text-white/50 uppercase">Role</div>
                      <div className="font-display mt-1 text-[10px] font-black text-[#bbf7d0]">GLOO &amp; REVIVE</div>
                    </div>
                  </div>
                  <div className="mt-1.5 text-[8px] font-bold text-white/60">
                    Total Squad Kills: <span className="text-[#fde047]">{snap.summary.kills + snap.summary.allyKills}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Glowing Coins & XP Reward Strip */}
            <div className="mt-2.5 grid w-full grid-cols-2 gap-2">
              <div className="flex items-center justify-center gap-1.5 rounded-xl border border-[#f59e0b]/45 bg-[#78350f]/35 py-1.5">
                <span className="text-[10px] font-black text-[#fde68a] uppercase">Coins</span>
                <span className="font-display tabular-nums text-base font-black text-[#facc15]">+{snap.summary.coinsEarned}</span>
              </div>
              <div className="flex items-center justify-center gap-1.5 rounded-xl border border-[#22c55e]/45 bg-[#14532d]/35 py-1.5">
                <span className="text-[10px] font-black text-[#bbf7d0] uppercase">XP</span>
                <span className="font-display tabular-nums text-base font-black text-[#4ade80]">+{snap.summary.xpEarned}</span>
              </div>
            </div>

            <div className="mt-3.5 flex w-full gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.returnToLobby()}
                className="font-display flex-1 cursor-pointer rounded-2xl border border-white/25 bg-white/10 py-2.5 text-sm font-black text-white transition-colors hover:bg-white/20"
              >
                Lobby
              </button>
              <button
                type="button"
                onClick={handleStartMatch}
                className="font-display flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-2xl border-2 border-[#fde047] bg-gradient-to-r from-[#f59e0b] to-[#ea580c] py-2.5 text-sm font-black text-white shadow-[0_4px_18px_rgba(245,158,11,0.45)] active:scale-95"
              >
                <RotateCcw className="h-4 w-4" /> Play Again
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Luck Royale, Monthly VIP ₹899, Store, Bundles & Gun Skins Modal */}
      {storeTab !== null && (
        <DiamondStoreModal
          user={user}
          coins={displayCoins}
          diamonds={displayDiamonds}
          membershipActive={Boolean(wallet?.membershipActive)}
          membershipExpiresAtMs={wallet?.membershipExpiresAtMs ?? 0}
          membershipLastClaimMs={wallet?.membershipLastClaimMs ?? 0}
          instagramHandle={wallet?.instagramHandle ?? ''}
          vipCreators={vipCreators}
          unlockedSkins={displaySkins}
          activeSkin={displayActiveSkin}
          unlockedGunSkins={displayGunSkins}
          activeGunSkin={displayActiveGunSkin}
          luckSpinCount={wallet?.luckSpinCount ?? 0}
          luckClaimedIds={wallet?.luckClaimedIds ?? []}
          newSkinIds={newRewards.skins}
          newGunSkinIds={newRewards.gunSkins}
          onClearNewSkin={(id) => clearNewReward('skins', id)}
          onClearNewGunSkin={(id) => clearNewReward('gunSkins', id)}
          paymentSettings={paymentSettings}
          myOrders={myOrders}
          initialTab={storeTab}
          authError={authError}
          onSignIn={handleSignIn}
          onClaimDailyVip={handleClaimDailyVip}
          onSaveInstagram={handleSaveInstagram}
          onBuyOrEquipSkin={handleBuyOrEquipSkin}
          onBuyOrEquipGunSkin={handleBuyOrEquipGunSkin}
          onLuckSpinCommit={handleLuckSpinCommit}
          onLuckReset={handleLuckReset}
          onGoldSpinCommit={handleGoldSpinCommit}
          onClose={() => setStoreTab(null)}
        />
      )}

      {vendingOpen && snap?.phase === 'playing' && (
        <VendingMachineModal
          machineName={snap.nearbyVendingName || 'Vending Machine'}
          ffTokens={snap.ffTokens}
          hasDownedTeammate={snap.hasDownedTeammate}
          onBuy={(itemId) => {
            const ok = engineRef.current?.buyFromVending(itemId);
            if (ok) showToast('Item purchased!');
          }}
          onClose={() => setVendingOpen(false)}
        />
      )}

      {lobbyModal === 'levelup' && (
        <LevelUpModal
          level={levelInfo.level}
          xp={displayXp}
          claimedLevels={wallet?.claimedLevelRewards ?? []}
          onClaimLevel={handleClaimLevelReward}
          onClose={() => setLobbyModal(null)}
        />
      )}

      {/* Free Fire Feature Modals */}
      {lobbyModal === 'characters' && (
        <CharactersModal
          diamonds={displayDiamonds}
          unlockedCharacters={displayCharacters}
          activeCharacter={displayActiveChar}
          onBuyOrEquip={handleBuyOrEquipCharacter}
          onNeedDiamonds={() => {
            setLobbyModal(null);
            setStoreTab('diamonds');
          }}
          onClose={() => setLobbyModal(null)}
        />
      )}

      {lobbyModal === 'pets' && (
        <PetsModal
          diamonds={displayDiamonds}
          unlockedPets={displayPets}
          activePet={displayActivePet}
          onBuyOrEquip={handleBuyOrEquipPet}
          onNeedDiamonds={() => {
            setLobbyModal(null);
            setStoreTab('diamonds');
          }}
          onClose={() => setLobbyModal(null)}
        />
      )}

      {lobbyModal === 'booyah' && (
        <BooyahPassModal
          xp={displayXp}
          diamonds={displayDiamonds}
          premium={Boolean(wallet?.booyahPassPremium)}
          claimedTiers={wallet?.booyahClaimedTiers ?? []}
          onBuyPremium={handleBuyBooyahPremium}
          onClaimTier={handleClaimBooyahTier}
          onNeedDiamonds={() => {
            setLobbyModal(null);
            setStoreTab('diamonds');
          }}
          onClose={() => setLobbyModal(null)}
        />
      )}

      {lobbyModal === 'settings' && (
        <SettingsModal
          user={user}
          muted={snap?.muted ?? false}
          sensitivity={snap?.sensitivity ?? 1.0}
          graphicsQuality={snap?.graphicsQuality ?? 'ultra'}
          aimMode={snap?.aimMode ?? 'default'}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onChangeSensitivity={(v) => engineRef.current?.setSensitivity(v)}
          onChangeGraphics={(q) => engineRef.current?.setGraphicsQuality(q)}
          onChangeAimMode={(m) => engineRef.current?.setAimMode(m)}
          onSignOut={() => void handleSignOut()}
          onClose={() => setLobbyModal(null)}
        />
      )}

      {lobbyModal === 'guild' && (
        <GuildModal
          user={user}
          myGuildId={wallet?.guildId ?? ''}
          guilds={guilds}
          customRooms={customRooms}
          onCreateGuild={handleCreateGuild}
          onJoinGuild={handleJoinGuild}
          onCreateGuildCustom={handleCreateGuildCustom}
          onLaunchRoom={handleLaunchCustomRoom}
          onSignIn={handleSignIn}
          onClose={() => setLobbyModal(null)}
        />
      )}

      {lobbyModal === 'custom' && (
        <CustomRoomsModal
          user={user}
          rooms={customRooms}
          onCreateRoom={handleCreateCustomRoom}
          onLaunchRoom={handleLaunchCustomRoom}
          onCopyText={handleCopyText}
          onSignIn={handleSignIn}
          onClose={() => setLobbyModal(null)}
        />
      )}

      {/* Profile, Copyable UID & Exact UID Friend Search Modal */}
      {showProfile && (
        <ProfileModal
          user={user}
          playerName={user ? user.displayName?.split(' ')[0] || 'Hero' : 'Guest'}
          level={levelInfo.level}
          xp={displayXp}
          wins={displayWins}
          bestKills={snap?.bestKills ?? wallet?.bestKills ?? 0}
          profiles={profiles}
          likes={profileLikes}
          requests={friendRequests}
          currentRoomId={currentRoomId}
          onCopyText={handleCopyText}
          onSendFriendRequest={(toId, toName) => void handleSendFriendRequest(toId, toName)}
          onRespondRequest={(reqId, st) => void handleRespondFriendRequest(reqId, st)}
          onInvitePlayer={(toId, inviteType) => void handleInvitePlayer(toId, inviteType)}
          onLikeProfile={(toId) => void handleLikeProfile(toId)}
          onClose={() => setShowProfile(false)}
        />
      )}

      {/* Visual Controls Guide Modal (Hindi/Hinglish) */}
      {showGuide && <HowToPlayModal onClose={() => setShowGuide(false)} />}

      {/* Mic Permission Allow Guide Modal (Hindi/Hinglish) */}
      {showMicHelp && (
        <MicPermissionModal
          errorMessage={micHelpReason}
          onRetryMic={() => {
            if (playMode === 'online' && userRef.current) {
              void voiceRef.current?.enableMic();
            } else {
              void handleSelectMode('online');
            }
          }}
          onClose={() => setShowMicHelp(false)}
        />
      )}

      {/* Admin Panel */}
      {showAdmin && isAdmin && (
        <AdminPanelModal
          orders={adminOrders}
          paymentSettings={paymentSettings}
          adminWallets={adminWallets}
          adminActivities={adminActivities}
          onClose={() => setShowAdmin(false)}
        />
      )}
    </div>
  );
}
