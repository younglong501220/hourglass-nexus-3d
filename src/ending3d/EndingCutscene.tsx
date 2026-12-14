import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { ENDINGS, EndingKind } from './endingData';
import { SCENES } from './scenes';

interface Props {
  kind: EndingKind;
  partyIds: string[];
  /** 從結局畫卷重看：結尾按鈕改成「關閉」 */
  replay?: boolean;
  onDone: () => void;
}

function lerpKeys(keys: [number, number][], t: number) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i];
    const [t1, v1] = keys[i + 1];
    if (t <= t1) return t1 > t0 ? v0 + ((v1 - v0) * (t - t0)) / (t1 - t0) : v1;
  }
  return keys[keys.length - 1][1];
}

/** 結局過場：全螢幕 3D 動畫＋字幕＋結局標題卡，可隨時略過 */
export const EndingCutscene: React.FC<Props> = ({ kind, partyIds, replay, onDone }) => {
  const meta = ENDINGS[kind];
  const Scene = SCENES[kind];
  const tRef = useRef(0);
  const [started, setStarted] = useState(false);
  const [capIdx, setCapIdx] = useState(-1);
  const [card, setCard] = useState(false);
  const washRefs = useRef<(HTMLDivElement | null)[]>([]);
  const startedRef = useRef(false);

  // 測試版專用：可跳到指定秒數
  useEffect(() => {
    if (import.meta.env.VITE_TEST === '1') {
      (window as unknown as { __endingT?: unknown }).__endingT = tRef;
    }
  }, []);

  // 字幕、濾色、標題卡都用同一條時間軸（直接改 DOM，不會每格重畫）
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const t = tRef.current;
      if (startedRef.current) {
        let idx = -1;
        meta.captions.forEach((c, i) => {
          if (t >= c.at) idx = i;
        });
        setCapIdx((p) => (p === idx ? p : idx));
        setCard((p) => {
          const on = t >= meta.duration - 3.4;
          return p === on ? p : on;
        });
      }
      meta.washes.forEach((w, i) => {
        const el = washRefs.current[i];
        if (el) el.style.opacity = String(startedRef.current ? lerpKeys(w.keys, t) : 1);
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [kind]);

  const onStart = useMemo(
    () => () => {
      startedRef.current = true;
      setStarted(true);
    },
    [],
  );

  return (
    <div data-testid="ending-cutscene" className="absolute inset-0 bg-black text-white select-none overflow-hidden z-40">
      <Canvas dpr={[1, 1.5]} camera={{ fov: 42, position: [0, 3, 10], near: 0.1, far: 160 }} gl={{ antialias: true, powerPreference: 'high-performance' }}>
        <Suspense fallback={null}>
          <Scene tRef={tRef} onStart={onStart} partyIds={partyIds} />
        </Suspense>
      </Canvas>

      {/* 電影黑邊 */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[6%] bg-black" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[24%] bg-gradient-to-t from-black via-black/85 to-transparent" />

      {/* 濾色（黑幕、閃光、紅色警示） */}
      {meta.washes.map((w, i) => (
        <div key={i} ref={(el) => {
            washRefs.current[i] = el;
          }} className="pointer-events-none absolute inset-0" style={{ background: w.color, opacity: 1 }} />
      ))}

      {!started && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black text-amber-200 text-sm font-mono">
          <div className="w-10 h-10 border-4 border-amber-400/30 border-t-amber-300 rounded-full animate-spin" />
          準備結局動畫…
        </div>
      )}

      {/* 字幕 */}
      {started && !card && capIdx >= 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[5%] px-4 flex justify-center">
          <p key={capIdx} className="max-w-2xl text-center text-[15px] sm:text-xl leading-relaxed font-bold text-amber-50 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] animate-[fadeIn_0.7s_ease-out]">
            {meta.captions[capIdx].text}
          </p>
        </div>
      )}

      {/* 結局標題卡 */}
      {started && card && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-b from-slate-950/60 via-slate-950/80 to-slate-950/60 animate-[fadeIn_1.2s_ease-out] text-center px-4">
          <div className="text-amber-300 font-mono tracking-[0.4em] text-xs sm:text-sm">{meta.tag}</div>
          <h2 className="text-2xl sm:text-4xl font-extrabold font-serif-cinzel text-white drop-shadow">{meta.title}</h2>
          <div className="text-slate-300 text-xs sm:text-sm">因果迴廊 3D：沙漏旅人</div>
          <button onClick={onDone} className="mt-3 px-6 py-2.5 rounded-lg border-2 border-amber-400 bg-amber-600/90 hover:bg-amber-500 text-slate-950 font-black text-sm sm:text-base">
            {replay ? '關閉' : '繼續'}
          </button>
        </div>
      )}

      {/* 略過 */}
      {!card && (
        <button onClick={onDone} className="absolute right-2 top-[7%] sm:right-3 z-10 px-3 py-1.5 rounded border border-slate-500/70 bg-slate-950/70 hover:bg-slate-800 text-[12px] text-slate-200">
          略過 ⏭
        </button>
      )}
    </div>
  );
};

export default EndingCutscene;
