import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Music, Music2 } from 'lucide-react';
import { musicPlayer, MUSIC_MODES, THEME_TRACK, ERA_TRACKS } from '../audio/musicPlayer';
import { soundManager } from '../audio/soundManager';

/** 頂部列的 🎵 背景音樂選單：播放方式（主題＋時代／只主題／只時代／關閉）與音量 */
export const MusicControl: React.FC = () => {
  const state = useSyncExternalStore(musicPlayer.subscribe, musicPlayer.getState);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  // 點選單外面就關閉
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [open]);

  const off = state.mode === 'off';

  return (
    <div ref={boxRef} className="relative">
      <button
        onClick={() => {
          soundManager.playCursor();
          setOpen((v) => !v);
        }}
        title="背景音樂設定"
        aria-label="背景音樂設定"
        aria-expanded={open}
        className={`p-2 rounded border text-xs transition-all flex items-center gap-1 ${
          off ? 'bg-slate-900 border-slate-700 text-slate-500 hover:text-white' : 'bg-amber-950/70 border-amber-600 text-amber-300'
        }`}
      >
        {off ? <Music className="w-4 h-4" /> : <Music2 className="w-4 h-4" />}
        <span className="hidden sm:inline font-mono">音樂</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="背景音樂設定"
          className="absolute right-0 top-full mt-2 w-[min(19rem,calc(100vw-1.5rem))] snes-window p-3 z-[60] text-xs text-slate-200 shadow-2xl"
        >
          <div className="font-bold text-amber-300 mb-2 flex items-center gap-1.5">
            <Music2 className="w-4 h-4" /> 背景音樂
          </div>

          <div className="flex flex-col gap-1.5" role="radiogroup" aria-label="播放方式">
            {MUSIC_MODES.map((m) => (
              <button
                key={m.id}
                role="radio"
                aria-checked={state.mode === m.id}
                onClick={() => {
                  soundManager.playSelect();
                  musicPlayer.setMode(m.id);
                }}
                className={`text-left px-2.5 py-2 rounded border transition-colors min-h-[44px] ${
                  state.mode === m.id
                    ? 'bg-amber-900/50 border-amber-500 text-amber-100'
                    : 'bg-slate-900/70 border-slate-700 hover:border-slate-500'
                }`}
              >
                <div className="font-bold">{state.mode === m.id ? '● ' : '○ '}{m.label}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{m.hint}</div>
              </button>
            ))}
          </div>

          <label className="flex items-center gap-2 mt-3">
            <span className="shrink-0 text-slate-400">音量</span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={state.volume}
              onChange={(e) => musicPlayer.setVolume(Number(e.target.value))}
              className="flex-1 accent-amber-400"
              aria-label="背景音樂音量"
            />
            <span className="w-8 text-right font-mono">{state.volume}</span>
          </label>

          <div className="mt-3 pt-2 border-t border-slate-700/70 text-[11px] text-slate-400 leading-relaxed">
            <div>
              正在播放：
              <span className="text-cyan-300">
                {state.nowPlaying ? state.nowPlaying.title : '（無）'}
              </span>
            </div>
            <details className="mt-1">
              <summary className="cursor-pointer hover:text-slate-200">曲目一覽</summary>
              <ul className="mt-1 space-y-0.5">
                <li>主題曲：{THEME_TRACK.title}</li>
                {Object.values(ERA_TRACKS).map((t) => (
                  <li key={t.src}>
                    {t.label}：{t.title}
                  </li>
                ))}
              </ul>
            </details>
          </div>
        </div>
      )}
    </div>
  );
};
