import type { RealtimeClient, RtcSignalEvent, VoicePeerInfo } from './realtimeClient';

const ICE_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export interface VoiceStatus {
  micActive: boolean;
  micMuted: boolean;
  speakerMuted: boolean;
  localSpeaking: boolean;
  speakingUserIds: string[];
  voicePeers: VoicePeerInfo[];
  error: string | null;
}

export class VoiceChatManager {
  private client: RealtimeClient;
  private onStatus: (status: VoiceStatus) => void;
  private localStream: MediaStream | null = null;
  private pcs = new Map<string, RTCPeerConnection>();
  private audioEls = new Map<string, HTMLAudioElement>();
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private meterTimer: number | null = null;
  private freqBuf: Uint8Array<ArrayBuffer> | null = null;

  private micActive = false;
  private micMuted = false;
  private speakerMuted = false;
  private localSpeaking = false;
  private speakingMap = new Map<string, boolean>();
  private voicePeers: VoicePeerInfo[] = [];
  private error: string | null = null;

  constructor(client: RealtimeClient, onStatus: (status: VoiceStatus) => void) {
    this.client = client;
    this.onStatus = onStatus;
  }

  private emit(): void {
    const speakingUserIds: string[] = [];
    this.speakingMap.forEach((isSpeaking, uid) => {
      if (isSpeaking) speakingUserIds.push(uid);
    });
    this.onStatus({
      micActive: this.micActive,
      micMuted: this.micMuted,
      speakerMuted: this.speakerMuted,
      localSpeaking: this.localSpeaking,
      speakingUserIds,
      voicePeers: this.voicePeers,
      error: this.error,
    });
  }

  public async enableMic(): Promise<boolean> {
    this.error = null;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.error = 'Aapke browser mein mic voice chat supported nahi hai.';
      this.emit();
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      this.localStream = stream;
      this.micActive = true;
      this.micMuted = false;
      this.startSpeakingDetector(stream);
      this.client.setVoiceJoined(true);
      this.emit();

      // Initiate offers to already-joined voice peers (glare-safe: connect to everyone currently in voice)
      const myPeerId = this.client.getPeerId();
      this.voicePeers.forEach((peer) => {
        if (peer.peerId !== myPeerId && myPeerId < peer.peerId) {
          void this.createOffer(peer.peerId);
        }
      });
      return true;
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        this.error = 'Mic permission deny ho gaya! Browser settings mein Mic Allow karo.';
      } else if (name === 'NotFoundError') {
        this.error = 'Koi microphone nahi mila. Headset ya mic connect karo.';
      } else {
        this.error = 'Mic start nahi ho paaya. Dobara try karo.';
      }
      this.micActive = false;
      this.emit();
      return false;
    }
  }

  public disableMic(): void {
    this.stopSpeakingDetector();
    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
    }
    this.pcs.forEach((pc) => pc.close());
    this.pcs.clear();
    this.audioEls.forEach((el) => {
      el.pause();
      el.srcObject = null;
      el.remove();
    });
    this.audioEls.clear();
    this.micActive = false;
    this.micMuted = false;
    this.localSpeaking = false;
    this.client.sendSpeaking(false);
    this.client.setVoiceJoined(false);
    this.emit();
  }

  public toggleMicMute(): void {
    if (!this.micActive || !this.localStream) {
      void this.enableMic();
      return;
    }
    this.micMuted = !this.micMuted;
    this.localStream.getAudioTracks().forEach((t) => {
      t.enabled = !this.micMuted;
    });
    if (this.micMuted && this.localSpeaking) {
      this.localSpeaking = false;
      this.client.sendSpeaking(false);
    }
    this.emit();
  }

  public toggleSpeakerMute(): void {
    this.speakerMuted = !this.speakerMuted;
    this.audioEls.forEach((el) => {
      el.muted = this.speakerMuted;
    });
    this.emit();
  }

  public clearError(): void {
    this.error = null;
    this.emit();
  }

  public handleVoicePeersUpdate(peers: VoicePeerInfo[], joinedPeerId?: string, leftPeerId?: string): void {
    this.voicePeers = peers;
    if (leftPeerId) {
      this.closePeer(leftPeerId);
    }
    const activeIds = new Set(peers.map((p) => p.peerId));
    this.pcs.forEach((_, pid) => {
      if (!activeIds.has(pid)) this.closePeer(pid);
    });

    if (this.micActive && this.localStream) {
      const myPeerId = this.client.getPeerId();
      if (joinedPeerId && joinedPeerId !== myPeerId && myPeerId < joinedPeerId) {
        void this.createOffer(joinedPeerId);
      } else if (!joinedPeerId) {
        peers.forEach((p) => {
          if (p.peerId !== myPeerId && !this.pcs.has(p.peerId) && myPeerId < p.peerId) {
            void this.createOffer(p.peerId);
          }
        });
      }
    }
    this.emit();
  }

  public handleRemoteSpeaking(userId: string, speaking: boolean): void {
    if (speaking) {
      this.speakingMap.set(userId, true);
    } else {
      this.speakingMap.delete(userId);
    }
    this.emit();
  }

  public async handleRtcSignal(sig: RtcSignalEvent): Promise<void> {
    if (!this.micActive || !this.localStream) return;
    const peerId = sig.fromPeerId;
    if (!peerId || peerId === this.client.getPeerId()) return;

    if (sig.type === 'rtc:offer' && sig.sdp) {
      const pc = this.ensurePeerConnection(peerId);
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.client.sendRtcSignal('rtc:answer', peerId, { sdp: pc.localDescription ?? answer });
      } catch {
        // Ignore renegotiation race
      }
    } else if (sig.type === 'rtc:answer' && sig.sdp) {
      const pc = this.pcs.get(peerId);
      if (pc && pc.signalingState === 'have-local-offer') {
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
        } catch {
          // Ignore stale answer
        }
      }
    } else if (sig.type === 'rtc:ice' && sig.candidate) {
      const pc = this.pcs.get(peerId);
      if (pc) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(sig.candidate));
        } catch {
          // Ignore invalid candidate
        }
      }
    }
  }

  private ensurePeerConnection(peerId: string): RTCPeerConnection {
    const existing = this.pcs.get(peerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection(ICE_CONFIG);
    this.pcs.set(peerId, pc);

    if (this.localStream) {
      this.localStream.getTracks().forEach((track) => {
        pc.addTrack(track, this.localStream!);
      });
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this.client.sendRtcSignal('rtc:ice', peerId, { candidate: ev.candidate.toJSON() });
      }
    };

    pc.ontrack = (ev) => {
      const [stream] = ev.streams;
      if (!stream) return;
      let audio = this.audioEls.get(peerId);
      if (!audio) {
        audio = document.createElement('audio');
        audio.autoplay = true;
        audio.setAttribute('playsinline', 'true');
        audio.muted = this.speakerMuted;
        audio.style.display = 'none';
        document.body.appendChild(audio);
        this.audioEls.set(peerId, audio);
      }
      audio.srcObject = stream;
      void audio.play().catch(() => {
        // Autoplay policy will unlock on next user tap
      });
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.closePeer(peerId);
      }
    };

    return pc;
  }

  private async createOffer(peerId: string): Promise<void> {
    const pc = this.ensurePeerConnection(peerId);
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      this.client.sendRtcSignal('rtc:offer', peerId, { sdp: pc.localDescription ?? offer });
    } catch {
      // Ignore offer failure
    }
  }

  private closePeer(peerId: string): void {
    const pc = this.pcs.get(peerId);
    if (pc) {
      pc.close();
      this.pcs.delete(peerId);
    }
    const audio = this.audioEls.get(peerId);
    if (audio) {
      audio.pause();
      audio.srcObject = null;
      audio.remove();
      this.audioEls.delete(peerId);
    }
  }

  private startSpeakingDetector(stream: MediaStream): void {
    this.stopSpeakingDetector();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      const ctx = new AudioCtx();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      this.audioCtx = ctx;
      this.analyser = analyser;
      this.freqBuf = new Uint8Array(analyser.frequencyBinCount) as Uint8Array<ArrayBuffer>;

      this.meterTimer = window.setInterval(() => {
        if (!this.analyser || !this.freqBuf || this.micMuted) {
          if (this.localSpeaking) {
            this.localSpeaking = false;
            this.client.sendSpeaking(false);
            this.emit();
          }
          return;
        }
        this.analyser.getByteFrequencyData(this.freqBuf);
        let sum = 0;
        for (let i = 0; i < this.freqBuf.length; i++) sum += this.freqBuf[i];
        const avg = sum / this.freqBuf.length;
        const speakingNow = avg > 18;
        if (speakingNow !== this.localSpeaking) {
          this.localSpeaking = speakingNow;
          this.client.sendSpeaking(speakingNow);
          this.emit();
        }
      }, 120);
    } catch {
      // Non-blocking
    }
  }

  private stopSpeakingDetector(): void {
    if (this.meterTimer !== null) {
      window.clearInterval(this.meterTimer);
      this.meterTimer = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.analyser = null;
    this.freqBuf = null;
  }
}
