import type { EraId } from '../types/game';
import { ERAS_DATA } from '../data/eras';

/** 與 EraWorld3D 的 WARP_MS 相同（這個檔很小，不會把 3D 程式拉進主程式） */
export const WARP_MS_FALLBACK = 2600;

/** 把時代年份轉成數字（砂曆前＝負數；永恆維度＝null），給穿越時的年份動畫用 */
export function warpYears(era: EraId): { value: number | null; label: string } {
  const label = ERAS_DATA[era].timePeriod;
  const m = label.match(/([\d,]+)/);
  if (!m) return { value: null, label };
  const n = parseInt(m[1].replace(/,/g, ''), 10);
  return { value: label.includes('前') ? -n : n, label };
}
