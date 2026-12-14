import { CausalityEvent, GameEnding } from '../types/game';

export const INITIAL_CAUSALITY_EVENTS: CausalityEvent[] = [
  {
    id: 'seed_planted',
    sourceEra: 'BC_65M',
    targetEra: 'AD_2300',
    title: '世界樹之種與未來綠洲',
    pastAction: '在 三萬年前的創世火山口肥沃土壤中，親手埋下散發微光的神木種子。',
    futureConsequence: '原本砂曆 2480 年被酸雨與核塵覆蓋的廢土，生長出遮天蔽日的庇護綠洲，為倖存者建立溫暖家園，並孕育出神兵【因果折光】！',
    isCompleted: false,
    unlockedItemOrPerk: '獲得【因果折光・聖劍】且全體 HP 上限 +40',
  },
  {
    id: 'royal_treasury_seal',
    sourceEra: 'AD_600',
    targetEra: 'AD_1000',
    title: '四百年的時空魔力沉澱',
    pastAction: '在中世紀艾斯塔王城寶庫中，對古代黑魔導箱施加保護封印而不擅自開啟。',
    futureConsequence: '經過四百年的大氣乙太濃縮催化，西元 1000 年的慶典寶庫中開出了傳說級【虹色神聖護甲】！',
    isCompleted: false,
    unlockedItemOrPerk: '百年祭寶庫解鎖【虹色鎧甲】(全隊物理傷害減免 25%)',
  },
  {
    id: 'dryad_rescue',
    sourceEra: 'AD_600',
    targetEra: 'AD_1000',
    title: '森林精靈的千年感恩',
    pastAction: '在晨鐘大教堂地下迷宮消滅偽裝主教，拯救被魔氣囚禁的迷霧森林妖精。',
    futureConsequence: '妖精一族在百年祭盛典傳承後代，妖精後裔在慶典廣場贈送隊伍【太陽之石護身符】，提升合體技傷害！',
    isCompleted: false,
    unlockedItemOrPerk: '全體連攜合體技威力永久提高 30%',
  },
  {
    id: 'repair_generator',
    sourceEra: 'AD_2300',
    targetEra: 'END_OF_TIME',
    title: '深層地熱逆向超導',
    pastAction: '在未來機械廢墟修復停擺三百年以上的古代超導地熱發電機。',
    futureConsequence: '龐大的能量回波順著時空暗流逆流至【時砂之庭】，將星燈的引力光束完全激活，戰鬥中每回合自動回歸 10% MP！',
    isCompleted: false,
    unlockedItemOrPerk: '戰鬥每回合全體自動回復 6 MP',
  },
  {
    id: 'tame_tyrano',
    sourceEra: 'BC_65M',
    targetEra: 'AD_600',
    title: '龍騎士傳說的源頭',
    pastAction: '在原始時代擊敗並收服凶暴的【古代霸王暴龍】，傳授原始部族與龍共存之道。',
    futureConsequence: '中世紀艾斯塔王國因此誕生了傳奇龍騎士衛隊，魔王軍攻城受挫，王國戰力大幅提升！',
    isCompleted: false,
    unlockedItemOrPerk: '全體暴擊率增加 15%',
  },
];

export const GAME_ENDINGS: GameEnding[] = [
  {
    id: 'ending_paradise',
    title: '結局一：翠蔭綠洲與新世紀拂曉',
    condition: '完成「世界樹之種」＋「深層地熱逆向超導」，再擊敗噬時虛核',
    description: '歷史被徹底洗滌，荒蕪的未來轉化為森林綠洲，百年祭的慶典鐘聲響徹整個星球，凱恩與夥伴們乘坐時光機穿梭在美麗的世界各處。',
    unlocked: false,
    tag: '真・完美結局',
  },
  {
    id: 'ending_guardian',
    title: '結局二：時砂之庭的永恆守望者',
    condition: '沒有同時完成「世界樹之種」與「深層地熱逆向超導」，就擊敗噬時虛核',
    description: '雖然終焉被阻止，但滿目瘡痍的未來仍未復原。凱恩選擇留在無垠的時砂之庭，與孤獨的星燈為伴，永遠守護著時空的平穩。',
    unlocked: false,
    tag: '孤高守望結局',
  },
  {
    id: 'ending_dino_empire',
    title: '結局三：巨獸統治的大地',
    condition: '還沒打倒原始時代的熔岩霸龍（「龍騎士傳說」未發生），就挑戰噬時虛核並全軍覆沒（撤退不算）',
    description: '熔岩霸龍未被馴服，赤石部族被迫離開故土，艾斯塔王國延遲了數百年才建立，歷史走上了另一條荒野之路……',
    unlocked: false,
    tag: '奇異歷史結局',
  },
  {
    id: 'ending_reunion',
    title: '結局四：穿梭星空的重逢',
    condition: '六位夥伴每人都至少打贏過一場戰鬥，且五項因果完成至少四項（80%），再擊敗噬時虛核',
    description: '薇洛的傳送門被升級為永久星界門扉，艾斯塔百年祭盛典上，各個時代的朋友們齊聚一堂，共飲萬國之酒。',
    unlocked: false,
    tag: '溫馨大團圓結局',
  },
];

/** 結局四需要的因果數量（五項中至少四項，即 80%） */
export const REUNION_CAUSALITY_NEEDED = 4;
