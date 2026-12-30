import type { MatchPhase, MapVariant } from '../game/types';
import type { OnlinePlayerState } from './onlineService';

export interface VoicePeerInfo {
  peerId: string;
  userId: string;
  displayName: string;
  speaking: boolean;
}

export interface IncomingHitEvent {
  fromUserId: string;
  fromName: string;
  damage: number;
  weapon: string;
  headshot: boolean;
}

export interface IncomingGlooEvent {
  fromUserId: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  skinId: string;
}

export interface RtcSignalEvent {
  type: 'rtc:offer' | 'rtc:answer' | 'rtc:ice';
  fromPeerId: string;
  fromUserId: string;
  fromName: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

export interface RealtimeCallbacks {
  onConnectionChange?: (connected: boolean, roomId: string) => void;
  onPlayersUpdate?: (players: OnlinePlayerState[]) => void;
  onIncomingHit?: (hit: IncomingHitEvent) => void;
  onIncomingGloo?: (gloo: IncomingGlooEvent) => void;
  onVoicePeersUpdate?: (peers: VoicePeerInfo[], joinedPeerId?: string, leftPeerId?: string) => void;
  onVoiceSpeaking?: (peerId: string, userId: string, speaking: boolean) => void;
  onRtcSignal?: (sig: RtcSignalEvent) => void;
}

export class RealtimeClient {
  private ws: WebSocket | null = null;
  private roomId = 'main_arena';
  private userId = '';
  private peerId = '';
  private shortUid = '';
  private displayName = 'Player';
  private active = false;
  private reconnectTimer: number | null = null;
  private players = new Map<string, OnlinePlayerState>();
  private callbacks: RealtimeCallbacks;
  private voiceJoined = false;

  constructor(callbacks: RealtimeCallbacks) {
    this.callbacks = callbacks;
  }

  public getPeerId(): string {
    return this.peerId;
  }

  public getRoomId(): string {
    return this.roomId;
  }

  public isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  public connect(params: {
    roomId: string;
    userId: string;
    shortUid: string;
    displayName: string;
  }): void {
    const changed =
      this.roomId !== params.roomId ||
      this.userId !== params.userId ||
      this.displayName !== params.displayName;
    this.roomId = params.roomId || 'main_arena';
    this.userId = params.userId;
    this.peerId = params.userId;
    this.shortUid = params.shortUid;
    this.displayName = params.displayName || 'Player';
    this.active = true;

    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      if (changed && this.ws.readyState === WebSocket.OPEN) {
        this.players.clear();
        this.sendJoin();
      }
      return;
    }
    this.openSocket();
  }

  public disconnect(): void {
    this.active = false;
    this.voiceJoined = false;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
    this.players.clear();
    this.callbacks.onConnectionChange?.(false, this.roomId);
  }

  private openSocket(): void {
    if (!this.active) return;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;
    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws = ws;

    ws.onopen = () => {
      if (!this.active) {
        ws.close();
        return;
      }
      this.players.clear();
      this.sendJoin();
      if (this.voiceJoined) {
        this.send({ type: 'voice:join' });
      }
      this.callbacks.onConnectionChange?.(true, this.roomId);
    };

    ws.onmessage = (ev) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      const type = msg.type;
      if (type === 'joined') {
        const list = Array.isArray(msg.players) ? (msg.players as OnlinePlayerState[]) : [];
        this.players.clear();
        list.forEach((p) => {
          if (p && p.userId && p.userId !== this.userId) {
            this.players.set(p.userId, p);
          }
        });
        this.emitPlayers();
        if (Array.isArray(msg.voicePeers)) {
          this.callbacks.onVoicePeersUpdate?.(msg.voicePeers as VoicePeerInfo[]);
        }
      } else if (type === 'state') {
        const st = msg.state as OnlinePlayerState | undefined;
        if (st && st.userId && st.userId !== this.userId) {
          this.players.set(st.userId, st);
          this.emitPlayers();
        }
      } else if (type === 'peer:leave') {
        const uid = String(msg.userId ?? '');
        if (uid) {
          this.players.delete(uid);
          this.emitPlayers();
        }
        if (Array.isArray(msg.voicePeers)) {
          this.callbacks.onVoicePeersUpdate?.(msg.voicePeers as VoicePeerInfo[], undefined, String(msg.peerId ?? ''));
        }
      } else if (type === 'hit') {
        this.callbacks.onIncomingHit?.({
          fromUserId: String(msg.fromUserId ?? ''),
          fromName: String(msg.fromName ?? 'Enemy'),
          damage: Number(msg.damage ?? 15),
          weapon: String(msg.weapon ?? 'GUN'),
          headshot: Boolean(msg.headshot),
        });
      } else if (type === 'gloo') {
        this.callbacks.onIncomingGloo?.({
          fromUserId: String(msg.fromUserId ?? ''),
          x: Number(msg.x ?? 0),
          y: Number(msg.y ?? 0),
          z: Number(msg.z ?? 0),
          rotY: Number(msg.rotY ?? 0),
          skinId: String(msg.skinId ?? 'ice'),
        });
      } else if (type === 'voice:peers') {
        const peers = Array.isArray(msg.voicePeers) ? (msg.voicePeers as VoicePeerInfo[]) : [];
        this.callbacks.onVoicePeersUpdate?.(
          peers,
          typeof msg.joinedPeerId === 'string' ? msg.joinedPeerId : undefined,
          typeof msg.leftPeerId === 'string' ? msg.leftPeerId : undefined
        );
      } else if (type === 'voice:speaking') {
        this.callbacks.onVoiceSpeaking?.(
          String(msg.peerId ?? ''),
          String(msg.userId ?? ''),
          Boolean(msg.speaking)
        );
      } else if (type === 'rtc:offer' || type === 'rtc:answer' || type === 'rtc:ice') {
        this.callbacks.onRtcSignal?.({
          type,
          fromPeerId: String(msg.fromPeerId ?? ''),
          fromUserId: String(msg.fromUserId ?? ''),
          fromName: String(msg.fromName ?? 'Player'),
          sdp: msg.sdp as RTCSessionDescriptionInit | undefined,
          candidate: msg.candidate as RTCIceCandidateInit | undefined,
        });
      }
    };

    ws.onclose = () => {
      this.callbacks.onConnectionChange?.(false, this.roomId);
      if (this.active) this.scheduleReconnect();
    };

    ws.onerror = () => {
      try {
        ws.close();
      } catch {
        // Ignore
      }
    };
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null || !this.active) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket();
    }, 2000);
  }

  private emitPlayers(): void {
    this.callbacks.onPlayersUpdate?.(Array.from(this.players.values()));
  }

  private sendJoin(): void {
    this.send({
      type: 'join',
      roomId: this.roomId,
      userId: this.userId,
      peerId: this.peerId,
      shortUid: this.shortUid,
      displayName: this.displayName,
    });
  }

  public send(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(payload));
      } catch {
        // Ignore transient write error
      }
    }
  }

  public sendState(state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    hp: number;
    alive: boolean;
    phase: MatchPhase;
    skinId: string;
    gunSkinId: string;
    weaponId: string;
    parachuteOpen: boolean;
    characterId: string;
    petId: string;
    kills: number;
    emoteId: string;
    crouching: boolean;
    downed: boolean;
    reviveTarget?: string;
    mapVariant: MapVariant;
  }): void {
    this.send({ type: 'state', state });
  }

  public sendHit(targetUserId: string, damage: number, weapon: string, headshot: boolean): void {
    this.send({ type: 'hit', targetUserId, damage, weapon, headshot });
  }

  public sendGlooWall(x: number, y: number, z: number, rotY: number, skinId = 'ice'): void {
    this.send({ type: 'gloo', x, y, z, rotY, skinId });
  }

  public setVoiceJoined(joined: boolean): void {
    this.voiceJoined = joined;
    this.send({ type: joined ? 'voice:join' : 'voice:leave' });
  }

  public sendSpeaking(speaking: boolean): void {
    this.send({ type: 'voice:speaking', speaking });
  }

  public sendRtcSignal(
    type: 'rtc:offer' | 'rtc:answer' | 'rtc:ice',
    toPeerId: string,
    payload: { sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit }
  ): void {
    this.send({ type, toPeerId, ...payload });
  }
}
