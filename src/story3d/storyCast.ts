import type { EraId } from '../types/game';

/** 從台詞的「說話者」判斷是誰在說話 */
export function parseSpeaker(speaker: string): { id: string | null; hologram: boolean } {
  const hologram = speaker.includes('通訊');
  const map: [string, string][] = [
    ['凱恩', 'cross'],
    ['薇洛', 'lucca'],
    ['瑟琳', 'marle'],
    ['齒輪', 'robo'],
    ['烈娜', 'ayla'],
    ['夜梟', 'magus'],
    ['守門人', 'gatekeeper'],
    ['妖精', 'fairy'],
    ['倖存者', 'survivor'],
  ];
  for (const [k, id] of map) if (speaker.includes(k)) return { id, hologram };
  return { id: null, hologram: false }; // 旁白、地點、結局
}

/** 依台詞內容挑說話的動作與旁人的反應 */
export function pickGesture(text: string): { speaker: string; listeners: string | null } {
  const t = text.slice(0, 120);
  if (/小心|危險|快逃|糟了|不好|攻擊|魔物|吞噬/.test(t)) return { speaker: 'Interact', listeners: 'Block' };
  if (/太好了|成功|謝謝|哈哈|萬歲|乾杯|得救|重逢/.test(t)) return { speaker: 'Cheer', listeners: 'Cheer' };
  if (/[！!]/.test(t)) return { speaker: 'Interact', listeners: null };
  return { speaker: 'Interact', listeners: null };
}

export type VisionKind = 'seed_planted' | 'royal_treasury_seal' | 'dryad_rescue' | 'repair_generator' | 'tame_tyrano';

/** 改寫因果時播放的「未來幻視」：到受影響的時代，先看改變前、一陣光後看改變後 */
export const VISIONS: Record<
  VisionKind,
  { era: EraId; at: [number, number]; landmark: string | null; oasisAfter?: boolean; colors: string[]; before: string; after: string }
> = {
  seed_planted: {
    era: 'AD_2300',
    at: [0, -1.5],
    landmark: 'eden_oasis',
    oasisAfter: true,
    colors: ['#9affc8', '#ffd24a'],
    before: '砂曆 2480 年……酸雨不停落下的廢土',
    after: '三萬年前種下的世界樹，讓廢土化為翠蔭綠洲！',
  },
  royal_treasury_seal: {
    era: 'AD_1000',
    at: [0, -2],
    landmark: 'millennium_vault',
    colors: ['#ffd24a', '#ff9ae0', '#9ad8ff'],
    before: '砂曆 1220 年，百年祭的王立寶庫……',
    after: '四百年的封印醞釀，寶庫凝結出【虹色鎧甲】！',
  },
  dryad_rescue: {
    era: 'AD_1000',
    at: [0, -2],
    landmark: 'teleport_stage',
    colors: ['#ffe68a', '#ffb040'],
    before: '砂曆 1220 年，百年祭的星門展台……',
    after: '森林妖精的感恩化為【太陽之石】，合體技威力大增！',
  },
  repair_generator: {
    era: 'END_OF_TIME',
    at: [-1, -2],
    landmark: 'dimensional_gate_hub',
    colors: ['#5ae8ff', '#9ad8ff'],
    before: '時間盡頭的時砂之庭……',
    after: '地熱能量逆流而來，戰鬥中每次行動都會回復 MP！',
  },
  tame_tyrano: {
    era: 'AD_600',
    at: [0, -2],
    landmark: 'guardia_castle_past',
    colors: ['#ff7a3a', '#ffd24a'],
    before: '砂曆 820 年，艾斯塔王城……',
    after: '馴服霸龍的傳說流傳下來，騎士們的暴擊更加凌厲！',
  },
};
