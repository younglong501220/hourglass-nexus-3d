import { EraId, EraInfo } from '../types/game';
import imgPrehistoric from '../assets/images/era_prehistoric_1790569358106.webp';
import imgMedieval from '../assets/images/era_medieval.svg';
import imgSteamFair from '../assets/images/era_steam_fair.svg';
import imgWasteland from '../assets/images/era_rust_wasteland.svg';
import imgSandGarden from '../assets/images/era_sand_garden.svg';

export const ERAS_DATA: Record<EraId, EraInfo> = {
  BC_65M: {
    id: 'BC_65M',
    name: '原始時代',
    timePeriod: '砂曆前 30,000 年',
    subtitle: '巨獸咆哮與原始部族的大地',
    description: '火山熾熱噴發，參天巨樹與野性暴龍肆虐的大陸。部族首領烈娜守護著古老的火種與大地秘密。在這裡埋下的每一顆種子，都將在數萬年後引發翻天覆地的時空漣漪。',
    image: imgPrehistoric,
    bgGradient: 'from-amber-950 via-stone-900 to-emerald-950',
    themeMusicType: 'prehistoric',
    landmarks: [
      {
        id: 'sacred_crater',
        name: '創世巨火山口',
        description: '富含極高地熱靈氣的肥沃黑土，在此可播種「世界樹種子」改變未來氣候。',
        icon: '🌋',
        actionType: 'butterfly',
      },
      {
        id: 'tyrano_lair',
        name: '暴龍巢穴之谷',
        description: '盤踞著稱霸原始大陸的傳奇巨獸，擊敗牠可獲得古代紅寶石。',
        icon: '🦖',
        actionType: 'boss',
      },
      {
        id: 'primal_tribe',
        name: '赤石部族營地',
        description: '崇尚力量與篝火的部落，烈娜在此傳授原始武鬥之奧秘。',
        icon: '🏕️',
        actionType: 'talk',
      },
    ],
  },
  AD_600: {
    id: 'AD_600',
    name: '中世紀王國',
    timePeriod: '砂曆 820 年',
    subtitle: '騎士榮光與魔王軍陰影的亂世',
    description: '艾斯塔王國正面臨魔王軍團的全面威脅。大教堂陰暗走廊裡潛藏著魔物的擬態，王室寶庫與神秘森林妖精需要你的救援。',
    image: imgMedieval,
    bgGradient: 'from-slate-900 via-indigo-950 to-amber-950',
    themeMusicType: 'medieval',
    landmarks: [
      {
        id: 'guardia_castle_past',
        name: '艾斯塔王城大殿',
        description: '若在此修復皇家國庫防禦機關，百年祭未來的皇家寶庫將為你敞開！',
        icon: '🏰',
        actionType: 'butterfly',
      },
      {
        id: 'cathedral_shadows',
        name: '晨鐘大教堂地下迷宮',
        description: '被蛇妖擬態盤據的邪惡修道院，解救被困的鐘匠與林之精靈。',
        icon: '⛪',
        actionType: 'boss',
      },
      {
        id: 'mystic_forest',
        name: '迷霧修道院森林',
        description: '微弱低語的古老妖精樹靈，祈求有人能為大地留下淨水水晶。',
        icon: '🌲',
        actionType: 'butterfly',
      },
    ],
  },
  AD_1000: {
    id: 'AD_1000',
    name: '百年蒸汽祭',
    timePeriod: '砂曆 1220 年',
    subtitle: '慶典煙火與次元裂隙的起點',
    description: '艾斯塔城的百年蒸汽祭！街道上洋溢著歡騰的音樂與氣球。天才發明家薇洛在廣場中央展示「星門羅盤」，而那場突如其來的命運共鳴即將撕裂時空。',
    image: imgSteamFair,
    bgGradient: 'from-blue-950 via-slate-900 to-indigo-950',
    themeMusicType: 'present',
    landmarks: [
      {
        id: 'teleport_stage',
        name: '薇洛的星門展台',
        description: '時空裂隙開啟之地，神秘墜飾微光閃爍，連通無盡時代的起點。',
        icon: '🌀',
        actionType: 'explore',
      },
      {
        id: 'millennium_vault',
        name: '王立鐘錶博物館',
        description: '收藏著千年歷代珍寶，若歷史曾被改變，這裡會陳列出虹色神兵！',
        icon: '🏛️',
        actionType: 'explore',
      },
      {
        id: 'fair_tavern',
        name: '艾斯塔祭典酒館',
        description: '旅人們講述著各地不可思議的傳聞，包括時空裂隙的目擊情報。',
        icon: '🍺',
        actionType: 'talk',
      },
    ],
  },
  AD_2300: {
    id: 'AD_2300',
    name: '機械廢土 / 穹頂綠洲',
    timePeriod: '砂曆 2480 年',
    subtitle: '終焉殘片與文明餘燼的世界',
    description: '天空中飄灑著酸雨，鋼鐵穹頂與枯萎的大地在哭泣——但若你在 三萬年前種下世界樹之種，這裡將誕生不可思議的「翠蔭神木綠洲」，為倖存人類帶來希望！',
    image: imgWasteland,
    bgGradient: 'from-zinc-950 via-slate-900 to-teal-950',
    themeMusicType: 'future',
    landmarks: [
      {
        id: 'eden_oasis',
        name: '廢墟中心（命運分歧點）',
        description: '若原始時代播下神木種子：轉化為生機綠洲，獲取傳奇聖劍【因果折光】！',
        icon: '🌲',
        actionType: 'butterfly',
      },
      {
        id: 'derelict_factory',
        name: '遺棄機械生化工廠',
        description: '沉睡著失控的守護核心機器人 C-07（齒輪），重啟主伺服器修復他！',
        icon: '🤖',
        actionType: 'boss',
      },
      {
        id: 'thermal_power_station',
        name: '深層地熱超導中樞',
        description: '修復古代地熱發電機，能量將反向跨越時空激發「時砂之庭」的終極傳送機能！',
        icon: '⚡',
        actionType: 'butterfly',
      },
    ],
  },
  END_OF_TIME: {
    id: 'END_OF_TIME',
    name: '時砂之庭',
    timePeriod: '∞ 永恆維度',
    subtitle: '星沙庭園與所有時間的交匯處',
    description: '所有迷失於時空之人的避難所。一座漂浮在星海中的沙之庭園，一位拄著手杖的沙漏守門人，以及連接所有時代的星門環與噬時虛核的漆黑裂口。',
    image: imgSandGarden,
    bgGradient: 'from-purple-950 via-slate-950 to-indigo-950',
    themeMusicType: 'end_of_time',
    landmarks: [
      {
        id: 'eternal_streetlamp',
        name: '沙漏守門人與星燈',
        description: '守護時砂的守門人，在此可聆聽命運指引與回復全體狀態。',
        icon: '🏮',
        actionType: 'talk',
      },
      {
        id: 'dimensional_gate_hub',
        name: '萬象星門環',
        description: '可直接穿梭於任何已解鎖的時代節點，無限制跳躍！',
        icon: '🕳️',
        actionType: 'explore',
      },
      {
        id: 'omega_abyss',
        name: '終焉降臨點：噬時虛核',
        description: '吞噬所有時間線的毀滅寄生獸！唯有齊心協力的最強合體技才能拯救宇宙！',
        icon: '👁️',
        actionType: 'boss',
      },
    ],
  },
};
