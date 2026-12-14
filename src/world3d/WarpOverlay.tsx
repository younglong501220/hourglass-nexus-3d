import React, { useEffect, useState } from 'react';
import type { EraId } from '../types/game';
import { ERAS_DATA } from '../data/eras';
import { WARP_MS_FALLBACK, warpYears } from './warpInfo';

/** 時流扭曲的畫面效果：旋轉的時光漩渦＋年份飛快倒轉／前進 */
export function WarpOverlay({ from, to, onDone }: { from: EraId; to: EraId; onDone: () => void }) {
  const [year, setYear] = useState(warpYears(from).label);
  useEffect(() => {
    const a = warpYears(from);
    const b = warpYears(to);
    const t0 = performance.now();
    let raf = 0;
    const tick = () => {
      const k = Math.min(1, (performance.now() - t0) / (WARP_MS_FALLBACK * 0.8));
      if (a.value === null || b.value === null) {
        // 往返「永恆維度」：數字亂跳後定格
        setYear(k < 0.85 ? `砂曆 ${Math.floor(Math.random() * 99999).toLocaleString()} 年` : b.label);
      } else {
        const e = 1 - Math.pow(1 - k, 3);
        const v = Math.round(a.value + (b.value - a.value) * e);
        setYear(k >= 1 ? b.label : v < 0 ? `砂曆前 ${(-v).toLocaleString()} 年` : `砂曆 ${v.toLocaleString()} 年`);
      }
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const t = window.setTimeout(onDone, WARP_MS_FALLBACK);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t);
    };
  }, []);
  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden warp-overlay">
      <div className="absolute left-1/2 top-1/2 w-[220vmax] h-[220vmax] -translate-x-1/2 -translate-y-1/2 warp-swirl" />
      <div className="absolute inset-0 warp-flash" />
      <div className="absolute inset-x-0 top-[38%] flex flex-col items-center gap-1 text-center warp-text">
        <div className="text-[11px] sm:text-xs tracking-[0.3em] text-amber-200/90 font-bold">⏳ 沙漏之力・時流扭曲</div>
        <div className="text-2xl sm:text-4xl font-black text-white drop-shadow-[0_0_12px_rgba(255,210,120,0.9)] tabular-nums">{year}</div>
        <div className="text-sm sm:text-base text-amber-100 font-bold">
          {ERAS_DATA[from].name} → {ERAS_DATA[to].name}
        </div>
      </div>
    </div>
  );
}

