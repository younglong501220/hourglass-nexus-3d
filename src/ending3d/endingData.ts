// 四個結局的 3D 過場：鏡頭路線、字幕、畫面濾色，全部以「秒」為單位排時間軸。

export type V3 = [number, number, number];
export type EndingKind = 'paradise' | 'guardian' | 'dino' | 'reunion';

/** 劇情場景 id → 結局（故事裡演到這幕時先播過場） */
export const STEP_TO_ENDING: Record<string, EndingKind> = {
  ending_paradise_scene: 'paradise',
  ending_guardian_scene: 'guardian',
  ending_dino_scene: 'dino',
  ending_reunion_scene: 'reunion',
};

/** 結局畫卷裡的結局 id → 結局 */
export const ENDING_ID_TO_KIND: Record<string, EndingKind> = {
  ending_paradise: 'paradise',
  ending_guardian: 'guardian',
  ending_dino_empire: 'dino',
  ending_reunion: 'reunion',
};

export interface CamKey {
  t: number;
  pos: V3;
  look: V3;
}
export interface Caption {
  at: number;
  text: string;
}
/** 全畫面濾色：keys 是 [秒, 透明度]，中間線性漸變 */
export interface Wash {
  color: string;
  keys: [number, number][];
}

export interface EndingMeta {
  tag: string;
  title: string;
  duration: number;
  captions: Caption[];
  cam: CamKey[];
  washes: Wash[];
}

export const ENDINGS: Record<EndingKind, EndingMeta> = {
  paradise: {
    tag: '結局一',
    title: '翠蔭綠洲與新世紀拂曉',
    duration: 31,
    captions: [
      { at: 0.6, text: '三萬年前埋下的種子，在時間的另一端，長成了參天巨樹。' },
      { at: 5.4, text: '穹頂外不再下酸雨。暖流沿著樹根流遍廢土，大地長出第一片青草。' },
      { at: 9.6, text: '倖存者們走出穹頂，第一次看見真正的天空。' },
      { at: 15, text: '艾斯塔百年祭的鐘聲，越過四百年，傳到了這裡。' },
      { at: 19.5, text: '凱恩和夥伴們登上薇洛改良的時光船——把每一個被拯救的時代，都親眼再看一次。' },
    ],
    cam: [
      { t: 0, pos: [0, 10, 17], look: [0, 3, -5] },
      { t: 5, pos: [-7, 5, 13], look: [0, 6.5, -5] },
      { t: 9, pos: [-3.5, 2.4, 8.5], look: [-2, 1.6, -1] },
      { t: 13.5, pos: [3.2, 2.1, 7.5], look: [0, 2.4, -2] },
      { t: 16.5, pos: [0, 3, 10], look: [0, 2, 1] },
      { t: 20.5, pos: [10, 3.4, 11.5], look: [5, 1.8, 1.5] },
      { t: 24.5, pos: [10, 2.6, 12], look: [5.4, 3.5, 1.5] },
      { t: 29, pos: [4, 9, 17], look: [5.5, 15, 0] },
      { t: 31, pos: [4, 10, 18], look: [5.5, 17, 0] },
    ],
    washes: [
      { color: '#000', keys: [[0, 1], [1.2, 0], [29.5, 0], [31, 1]] },
      { color: '#fff7d0', keys: [[4, 0], [4.4, 0.55], [5.6, 0]] },
    ],
  },
  guardian: {
    tag: '結局二',
    title: '時砂之庭的永恆守望者',
    duration: 30,
    captions: [
      { at: 0.6, text: '噬時虛核在光芒中碎裂、消散。' },
      { at: 5, text: '時間重新開始流動——可是遠方的未來，依舊是一片灰色的廢土。' },
      { at: 11, text: '「總得有人留下來，看著這條時間線別再被啃食。」' },
      { at: 15.3, text: '凱恩把劍插進白沙，留在星燈旁守望。' },
      { at: 18.2, text: '薇洛想說些什麼，最後只是把自己的護目鏡留在他身邊。' },
      { at: 22.8, text: '（回到過去種下「世界樹之種」、修復「深層地熱超導中樞」，未來就會有不一樣的結局。）' },
    ],
    cam: [
      { t: 0, pos: [0, 3, 10.5], look: [0, 1.4, -2] },
      { t: 2.2, pos: [-3.5, 2.4, 7], look: [0, 1.9, -4] },
      { t: 3.4, pos: [0, 4.2, 9.5], look: [0, 2.2, -4] },
      { t: 7, pos: [1.8, 2.6, 8.2], look: [-3, 2.1, -1] },
      { t: 10.2, pos: [5.5, 2.4, 5.2], look: [4.8, 1.4, -1.5] },
      { t: 15, pos: [8.4, 1.7, -0.4], look: [5.4, 1.2, -3] },
      { t: 19, pos: [3.4, 2.2, 2.2], look: [4.7, 1.3, -2.6] },
      { t: 23.5, pos: [3, 4.5, 9], look: [5.5, 1.5, -3] },
      { t: 28, pos: [-2, 12, 19], look: [5.5, 1.5, -3] },
      { t: 30, pos: [-2.5, 13, 20], look: [5.5, 1.5, -3] },
    ],
    washes: [
      { color: '#000', keys: [[0, 1], [1, 0], [28.5, 0], [30, 1]] },
      { color: '#fff', keys: [[2.3, 0], [2.6, 0.7], [3.6, 0]] },
    ],
  },
  dino: {
    tag: '結局三',
    title: '巨獸統治的大地',
    duration: 30,
    captions: [
      { at: 0.6, text: '虛核的黑潮，吞沒了整支隊伍。' },
      { at: 6.4, text: '在意識消失前，凱恩看見歷史正被改寫——' },
      { at: 8.6, text: '熔岩霸龍從來沒有被馴服。牠的子孫佔據了整片大陸。' },
      { at: 13, text: '赤石部族被迫離開故土，向冰原遷徙。' },
      { at: 16, text: '沒有龍騎士守護的艾斯塔王國，晚了好幾百年才建立……' },
      { at: 19.6, text: '一陣熟悉的沙漏聲，把隊伍拉回現實。' },
      { at: 24.2, text: '這只是其中一條可能的歷史。還有機會改寫它。' },
    ],
    cam: [
      { t: 0, pos: [0, 2.6, 10], look: [0, 1.6, -3] },
      { t: 3, pos: [2, 2.2, 7], look: [0, 2.2, -4] },
      { t: 5.6, pos: [0, 4, 10], look: [0, 2, -2] },
      { t: 6.8, pos: [6, 1.5, 6.5], look: [0.5, 3.4, -3.5] },
      { t: 10, pos: [-1, 1.4, 7.5], look: [1, 3.6, -3.5] },
      { t: 13, pos: [4, 2.4, 8.5], look: [-3, 1.6, 1] },
      { t: 17.4, pos: [1, 2.8, 7.5], look: [-9, 1.8, -3] },
      { t: 18.4, pos: [0, 4, 10.5], look: [0, 1, 2] },
      { t: 22, pos: [1, 2.5, 7], look: [0, 0.9, 2] },
      { t: 26, pos: [0, 3, 8.8], look: [0, 1.4, 1.8] },
      { t: 30, pos: [0, 6.5, 14], look: [0, 1.2, 0] },
    ],
    washes: [
      { color: '#000', keys: [[0, 1], [1, 0], [4.6, 0], [5.6, 1], [6.1, 1], [7, 0], [17.6, 0], [18.2, 1], [18.9, 0], [28.5, 0], [30, 1]] },
      { color: '#14031f', keys: [[0.9, 0], [3, 0.4], [4.8, 0.9], [5.8, 0]] },
      { color: '#c01800', keys: [[6.1, 0], [7.2, 0.28], [17.4, 0.28], [18.2, 0]] },
    ],
  },
  reunion: {
    tag: '結局四',
    title: '穿梭星空的重逢',
    duration: 32,
    captions: [
      { at: 0.8, text: '一年後的百年蒸汽祭，薇洛的星門展台上，多了一座永不熄滅的星界門扉。' },
      { at: 5.6, text: '烈娜帶著赤石部族的烤肉，第一個衝出門來。' },
      { at: 8.6, text: '瑟琳穿著禮服，跟在中世紀的龍騎士後面。' },
      { at: 11.6, text: '齒輪從綠洲帶來一籃從沒見過的水果。' },
      { at: 14.6, text: '就連一向獨來獨往的夜梟，也靠在門邊，難得地舉起了杯子。' },
      { at: 19.5, text: '六個人、五個時代，在同一片煙火底下乾杯。' },
      { at: 25, text: '凱恩終於明白，他們一路拯救的，從來不只是時間。' },
    ],
    cam: [
      { t: 0, pos: [0, 2.8, 13], look: [0, 3, -5] },
      { t: 5, pos: [0, 2.1, 7], look: [0, 2.6, -5] },
      { t: 8, pos: [5.5, 2.3, 5.5], look: [0, 1.8, -2] },
      { t: 13, pos: [-5.5, 2.3, 5.5], look: [0, 1.8, -1] },
      { t: 17, pos: [0, 2.4, 8.5], look: [0, 1.3, 0.5] },
      { t: 21, pos: [0, 2.1, 7.2], look: [0, 1.5, 1.2] },
      { t: 25, pos: [0, 2.7, 9.2], look: [0, 3.3, 0] },
      { t: 29, pos: [0, 5, 16], look: [0, 5.5, -2] },
      { t: 32, pos: [0, 8, 22], look: [0, 7, -3] },
    ],
    washes: [{ color: '#000', keys: [[0, 1], [1.4, 0]] }],
  },
};
