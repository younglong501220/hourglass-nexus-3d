// 背景音樂（作者原創 6 首）：主題曲 Where The Pendulum Rests ＋ 五個時代各一首。
// 播放方式（可在遊戲內切換，設定會記住）：
//   auto   主題曲為主；進入「五大時代地圖」或戰鬥時，換成當下時代的音樂（預設）
//   theme  全程只放主題曲
//   era    全程放當下時代的音樂
//   off    關閉背景音樂（音效不受影響）
// 瀏覽器規定要等玩家第一次點擊或按鍵後才能出聲，所以第一次互動後才開始播放。

import type { EraId } from '../types/game';

// 手機（特別是 iPhone／iPad 的 Safari）只有在手指「放開」時才算玩家同意出聲，
// 只聽 pointerdown（手指剛按下）會一直被拒絕，所以改成同時聽放開、點擊和按鍵。
const GESTURE_EVENTS = ['pointerup', 'touchend', 'click', 'keydown'] as const;
function onNextGesture(fn: () => void) {
  const handler = () => {
    GESTURE_EVENTS.forEach((ev) => window.removeEventListener(ev, handler, true));
    fn();
  };
  GESTURE_EVENTS.forEach((ev) => window.addEventListener(ev, handler, true));
}
// iPhone 側邊的靜音開關會讓 Web Audio 沒有聲音；宣告這是「播放音樂」，靜音開關打開時也照常播放（Safari 16.4 起支援）
function preferPlaybackSession() {
  try {
    const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (s) s.type = 'playback';
  } catch {
    /* 不支援就略過 */
  }
}

export type MusicMode = 'auto' | 'theme' | 'era' | 'off';
export type MusicScene = 'theme' | 'era';

export interface MusicTrack {
  title: string;
  label: string;
  src: string;
}

export const THEME_TRACK: MusicTrack = {
  title: 'Where The Pendulum Rests',
  label: '主題曲',
  src: './music/where-the-pendulum-rests.mp3',
};

export const ERA_TRACKS: Record<EraId, MusicTrack> = {
  BC_65M: { title: 'Survival of the Last', label: '1. 原始時代', src: './music/survival-of-the-last.mp3' },
  AD_600: { title: 'The Sun Over Astar', label: '2. 中世紀王國', src: './music/the-sun-over-astar.mp3' },
  AD_1000: { title: 'Beneath the Copper Sky', label: '3. 百年蒸汽祭', src: './music/beneath-the-copper-sky.mp3' },
  AD_2300: { title: '穹頂下的最後一滴雨', label: '4. 機械廢土／穹頂綠洲', src: './music/last-raindrop-under-the-dome.mp3' },
  END_OF_TIME: { title: 'Gardens of the Timeless', label: '5. 時砂之庭', src: './music/gardens-of-the-timeless.mp3' },
};

export const MUSIC_MODES: { id: MusicMode; label: string; hint: string }[] = [
  { id: 'auto', label: '主題曲＋時代曲', hint: '平時放主題曲，進入時代地圖或戰鬥時換成該時代的音樂' },
  { id: 'theme', label: '只放主題曲', hint: '全程播放 Where The Pendulum Rests' },
  { id: 'era', label: '只放時代曲', hint: '全程播放當下所在時代的音樂' },
  { id: 'off', label: '關閉音樂', hint: '只保留音效' },
];

export interface MusicState {
  mode: MusicMode;
  volume: number; // 0..100
  nowPlaying: MusicTrack | null;
}

const STORAGE_KEY = 'hourglass-nexus-3d:bgm';
const FADE_MS = 700;

function load(): { mode: MusicMode; volume: number } {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    const mode: MusicMode = ['auto', 'theme', 'era', 'off'].includes(s.mode) ? s.mode : 'auto';
    const volume = typeof s.volume === 'number' ? Math.max(0, Math.min(100, s.volume)) : 55;
    return { mode, volume };
  } catch {
    return { mode: 'auto', volume: 55 };
  }
}

class MusicPlayer {
  private state: MusicState = { ...load(), nowPlaying: null };
  private listeners = new Set<() => void>();
  private era: EraId = 'AD_1000';
  private scene: MusicScene = 'theme';
  private allMuted = false; // 遊戲原本的「全部靜音」鈕
  private unlocked = false;
  private audio: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private fadeTimer: number | null = null;
  private hiddenPaused = false;

  constructor() {
    if (typeof window === 'undefined') return;
    preferPlaybackSession();
    onNextGesture(() => {
      if (this.unlocked) return;
      this.unlocked = true;
      this.sync();
    });
    document.addEventListener('visibilitychange', () => {
      if (!this.audio) return;
      if (document.hidden) {
        if (!this.audio.paused) { this.hiddenPaused = true; this.audio.pause(); }
      } else if (this.hiddenPaused) {
        this.hiddenPaused = false;
        this.sync();
      }
    });
  }

  // ---- React 訂閱 ----
  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getState = () => this.state;
  private emit(patch: Partial<MusicState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((fn) => fn());
  }
  private persist() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode: this.state.mode, volume: this.state.volume })); } catch { /* 無痕模式 */ }
  }

  // ---- 遊戲呼叫 ----
  /** 告訴播放器目前所在時代與畫面（平時／時代地圖或戰鬥） */
  setContext(era: EraId, scene: MusicScene) {
    this.era = era;
    this.scene = scene;
    this.sync();
  }
  setAllMuted(muted: boolean) {
    this.allMuted = muted;
    this.sync();
  }
  setMode(mode: MusicMode) {
    this.emit({ mode });
    this.persist();
    this.sync();
  }
  setVolume(volume: number) {
    this.emit({ volume: Math.max(0, Math.min(100, Math.round(volume))) });
    this.persist();
    if (this.fadeTimer === null) this.setVol(this.target());
  }

  // ---- 內部 ----
  private wanted(): MusicTrack | null {
    const { mode } = this.state;
    if (mode === 'off' || this.allMuted) return null;
    if (mode === 'theme') return THEME_TRACK;
    if (mode === 'era') return ERA_TRACKS[this.era];
    return this.scene === 'era' ? ERA_TRACKS[this.era] : THEME_TRACK;
  }
  private target() { return (this.state.volume / 100) * 0.85; }
  private getVol() { return this.gain ? this.gain.gain.value : this.audio?.volume ?? 0; }
  private setVol(v: number) {
    if (this.gain) this.gain.gain.value = v;
    else if (this.audio) this.audio.volume = v;
  }
  private ensureAudio() {
    if (this.audio) return this.audio;
    const a = new Audio();
    a.loop = true;
    a.preload = 'auto';
    this.audio = a;
    // iPhone／iPad 不能用 audio.volume 調音量，接到 Web Audio 的音量節點
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        this.ctx = new Ctx();
        this.gain = this.ctx.createGain();
        this.gain.gain.value = 0;
        this.ctx.createMediaElementSource(a).connect(this.gain);
        this.gain.connect(this.ctx.destination);
      }
    } catch {
      this.ctx = null;
      this.gain = null;
    }
    return a;
  }

  private sync() {
    const want = this.wanted();
    if (!this.unlocked || (typeof document !== 'undefined' && document.hidden)) {
      this.emit({ nowPlaying: want });
      return;
    }
    const a = this.audio;
    const current = this.state.nowPlaying;
    if (!want) {
      this.emit({ nowPlaying: null });
      if (a && !a.paused) this.fade(0, () => a.pause());
      return;
    }
    if (a && !a.paused && current && current.src === want.src) {
      this.fade(this.target());
      return;
    }
    const start = () => {
      const audio = this.ensureAudio();
      if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
      if (!audio.src.endsWith(want.src.replace('./', '/'))) audio.src = want.src;
      this.setVol(0);
      this.emit({ nowPlaying: want });
      audio.play().then(
        () => this.fade(this.target()),
        () => {
          // 瀏覽器仍不允許播放：等下一次點擊再試
          this.unlocked = false;
          onNextGesture(() => {
            this.unlocked = true;
            this.sync();
          });
        },
      );
    };
    // 換曲：先淡出舊曲再播新曲
    if (a && !a.paused) this.fade(0, start);
    else start();
  }

  private fade(to: number, done?: () => void) {
    if (!this.audio) { done?.(); return; }
    if (this.fadeTimer !== null) window.clearInterval(this.fadeTimer);
    const from = this.getVol();
    const t0 = performance.now();
    this.fadeTimer = window.setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / FADE_MS);
      this.setVol(from + (to - from) * k);
      if (k >= 1) {
        window.clearInterval(this.fadeTimer!);
        this.fadeTimer = null;
        done?.();
      }
    }, 30);
  }
}

export const musicPlayer = new MusicPlayer();
