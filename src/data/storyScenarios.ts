import { StoryStep } from '../types/game';

export const STORY_SCENARIOS: Record<string, StoryStep> = {
  prologue: {
    id: 'prologue',
    era: 'AD_1000',
    speaker: '艾斯塔百年蒸汽祭 ‧ 中央廣場',
    title: '序章：時空裂隙的召喚',
    dialogue: `百年蒸汽祭的中央廣場上，薇洛展示的「星門羅盤」突然失控，與鐘樓頂端的古老沙漏產生共振，空間被撕出一道旋轉的星門！

站在展台旁的老鐘匠歐文師傅——你的師父——被捲了進去，地上只留下他隨身的沙漏墜飾，沙粒正倒著往上流。衛兵正朝這裡趕來，空氣中瀰漫著電弧與焦味。

凱恩，你必須在此刻做出抉擇！`,
    isCustomActionAllowed: true,
    choices: [
      {
        text: '【選項 1】撿起沙漏墜飾，立刻跳入星門追尋師父。',
        consequenceText: '你彎腰拾起發光的沙漏墜飾，墜飾與你手中的長劍產生強烈共振！在警衛隊驚呼聲中，你縱身躍入漆黑扭曲的時空漩渦！強烈的失重感席卷全身……',
        nextStepId: 'arrive_ad_600_direct',
        teleportEra: 'AD_600',
      },
      {
        text: '【選項 2】讓薇洛迅速調整傳送機頻率，鎖定師父掉落的確切時間座標再進入。',
        consequenceText: '薇洛飛快敲打控制台：「頻率同步 94%！座標定位在中世紀艾斯塔（砂曆 820 年）！拿上備用能源電池！」裝備校準完成後，你們兩人從容跨入穩定化的蟲洞。',
        nextStepId: 'arrive_ad_600_calibrated',
        teleportEra: 'AD_600',
        rewardItem: 'ether',
      },
      {
        text: '【選項 3】拔出佩劍，先阻止被時空裂縫吸引並湧入廣場的異次元魔物。',
        consequenceText: '你鏗鏘拔出長劍，斬斷從時空裂隙探出的紫黑色觸鬚！保護了廣場上驚慌的鎮民，隨後立刻進入戰鬥迎擊異次元狂暴生物！',
        nextStepId: 'prologue_battle_clear',
        startBattleEnemyId: 'rift_beast',
      },
    ],
  },

  prologue_battle_clear: {
    id: 'prologue_battle_clear',
    era: 'AD_1000',
    speaker: '薇洛 (蒸汽發明家)',
    title: '序章：裂隙肅清',
    dialogue: `「好身手，凱恩！魔物已經被趕走了，但星門的光芒正在衰退！如果現在不進去，座標就會永久漂移，歐文師傅就再也回不來了！」`,
    choices: [
      {
        text: '拿起墜飾，與薇洛攜手跳入時空門！',
        consequenceText: '墜飾的光芒再度盛放，裹挾著你們穿越無盡的次元洪流，降落在了四百年前的中世紀森林！',
        nextStepId: 'arrive_ad_600_direct',
        teleportEra: 'AD_600',
      },
    ],
  },

  arrive_ad_600_direct: {
    id: 'arrive_ad_600_direct',
    era: 'AD_600',
    speaker: '中世紀艾斯塔 ‧ 白樺峽谷森林',
    title: '第一章：四百年前的風聲',
    dialogue: `耳邊傳來風吹過樹冠的沙沙聲。你們墜落在茂密的原始樹林草地上。遠處赫然聳立著一座比百年祭更古樸威嚴的城堡——艾斯塔王城！\n\n然而，附近的村民低聲啜泣，傳聞城堡中的「晨鐘大教堂」發生了異變，主教被魔物替換，而一位自稱來自未來的白鬍子鐘匠正被軟禁在大教堂地下！`,
    isCustomActionAllowed: true,
    choices: [
      {
        text: '潛入晨鐘大教堂，揭露魔物的偽裝並救出師父。',
        consequenceText: '你們推開莊嚴卻陰森的教堂銅門，修女們眼中閃爍著冷酷的凶光，魔王軍的爪牙現形了！',
        startBattleEnemyId: 'yakra_boss',
        nextStepId: 'cathedral_cleared',
      },
      {
        text: '在迷霧森林探索，尋找被困的森林妖精樹靈。',
        consequenceText: '在古木樹蔭下，你們發現了被怨氣纏繞的幼小森林精靈。用淨化之泉解救了它，古老的妖精立下了千年之約！',
        butterflyKey: 'dryad_rescue',
        nextStepId: 'spirit_saved',
      },
      {
        text: '尋找古代時空裂隙，嘗試開啟前往更遙遠時代的蟲洞。',
        consequenceText: '沙漏墜飾再次在祭壇發熱，引導你們穿過時空夾縫，望向更狂暴的遠古大地……',
        teleportEra: 'BC_65M',
        nextStepId: 'arrive_bc_65m',
      },
    ],
  },

  arrive_ad_600_calibrated: {
    id: 'arrive_ad_600_calibrated',
    era: 'AD_600',
    speaker: '薇洛 (蒸汽發明家)',
    title: '第一章：精準著陸',
    dialogue: `「看！儀表顯示這裡是砂曆 820 年！我的掃描儀偵測到了墜飾的同頻波長——就在前方的晨鐘大教堂！歐文師傅一定被關在那裡。」

薇洛握緊扳手：「教堂的修女行為古怪，搞不好整座教堂都被魔物佔據了！」`,
    isCustomActionAllowed: true,
    choices: [
      {
        text: '刻不容緩！突襲晨鐘大教堂消滅魔王軍！',
        consequenceText: '兩人拔出武器殺入修道院大廳，直取偽裝主教千針蟲！',
        startBattleEnemyId: 'yakra_boss',
        nextStepId: 'cathedral_cleared',
      },
      {
        text: '先前往王城守護寶庫，加強封印避免古代黑箱被魔物掠奪。',
        consequenceText: '你們成功修復了王城寶庫的防護法陣，並未貪婪打開黑箱，因果之線劇烈變動……四百年後的寶庫將凝結出神器！',
        butterflyKey: 'royal_treasury_seal',
        nextStepId: 'cathedral_cleared',
      },
    ],
  },

  cathedral_cleared: {
    id: 'cathedral_cleared',
    era: 'AD_600',
    speaker: '瑟琳 (神殿見習弓手)',
    title: '第一章：真理與羈絆',
    dialogue: `「凱恩！薇洛！真的是你們！」歐文師傅鬆了一口氣。教堂的見習弓手瑟琳早就懷疑主教是魔物假扮的，決定加入你們的旅程。

師父把沙漏墜飾交到你手上：「這東西能穩住星門，帶著它，去把錯亂的時間線修好！」此時，教堂頂端的時空裂口再度暴走，將你們吸往時間軸的最深處……！`,
    choices: [
      {
        text: '穿越裂縫，前往【原始時代 (砂曆前 30,000 年)】！',
        consequenceText: '灼熱的火山灰撲面而來，大地劇烈轟鳴！歡迎來到遠古巨獸稱霸的原始洪荒！',
        teleportEra: 'BC_65M',
        nextStepId: 'arrive_bc_65m',
      },
      {
        text: '穿越裂縫，前往【機械廢土 (砂曆 2480 年)】！',
        consequenceText: '冷冽刺骨的酸雨滴在破碎的生化穹頂上，你們看到了人類文明毀滅後的悽涼餘燼……',
        teleportEra: 'AD_2300',
        nextStepId: 'arrive_ad_2300',
      },
    ],
  },

  spirit_saved: {
    id: 'spirit_saved',
    era: 'AD_600',
    speaker: '迷霧修道院森林妖精',
    title: '蝴蝶漣漪：生機之契',
    dialogue: `「善良的旅行者……我們將守護這片土地直到四百年後。當你們回到百年祭時，我們的族人必將獻上祝福……」\n\n【因果蝴蝶效應觸發】全體連攜合體技傷害永久提升 30%！`,
    choices: [
      {
        text: '回頭討伐教堂妖僧，救出被困的師父。',
        consequenceText: '懷抱森林祝福的你們力量大增，挺進教堂核心！',
        startBattleEnemyId: 'yakra_boss',
        nextStepId: 'cathedral_cleared',
      },
    ],
  },

  arrive_bc_65m: {
    id: 'arrive_bc_65m',
    era: 'BC_65M',
    speaker: '烈娜 (赤石部族戰士)',
    title: '第二章：蠻荒大地的火種',
    dialogue: `「外來的旅人！你們的眼神很堅定，烈娜敬重勇士！」烈娜把石斧扛在肩上。

「火山在發怒，熔岩霸龍被震醒，在火山口發狂了！如果不及時處理，所有生靈都會化為焦土！」`,
    isCustomActionAllowed: true,
    choices: [
      {
        text: '在創世火山口肥沃的黑土中，種下【世界樹之種】！',
        consequenceText: '你在高熱的火山口邊緣挖開土壤，將神木種子埋下。種子在地下生根，時空雷達顯示：砂曆 2480 年的未來廢土正綻放出浩瀚的翡翠色綠意！',
        butterflyKey: 'seed_planted',
        nextStepId: 'arrive_bc_65m_planted',
      },
      {
        text: '挑戰火山口的【熔岩霸龍】！',
        consequenceText: '暴龍發出震天咆哮，熾熱的熔岩口水滴落在岩石上，戰鬥一觸即發！',
        startBattleEnemyId: 'tyrano_boss',
        nextStepId: 'tyrano_defeated',
      },
      {
        text: '前往時空之門，轉移至【未來機械廢土 (砂曆 2480 年)】檢驗因果變化。',
        consequenceText: '時空之門光芒一閃，你們踏入了千年後的命運十字路口。',
        teleportEra: 'AD_2300',
        nextStepId: 'arrive_ad_2300',
      },
    ],
  },

  arrive_bc_65m_planted: {
    id: 'arrive_bc_65m_planted',
    era: 'BC_65M',
    speaker: '時空羅盤通訊 (薇洛)',
    title: '因果改寫完成',
    dialogue: `「天哪！凱恩！快看儀表數據！砂曆 2480 年的未來廢土坐標正在被實時覆寫！原本寸草不生的酸雨荒漠，現在居然出現了覆蓋半個大陸的森林綠洲！這就是蝴蝶效應的奇蹟！」`,
    choices: [
      {
        text: '討伐原始暴龍，確保部族存續與龍騎士血統。',
        consequenceText: '烈娜高呼：「夥伴們，上！讓暴龍見識人類與時空行者的勇氣！」',
        startBattleEnemyId: 'tyrano_boss',
        nextStepId: 'tyrano_defeated',
      },
      {
        text: '前往【未來機械廢土 (砂曆 2480 年)】親眼見證綠洲與神兵！',
        consequenceText: '時空扭曲發動，躍遷至砂曆 2480 年！',
        teleportEra: 'AD_2300',
        nextStepId: 'arrive_ad_2300',
      },
    ],
  },

  tyrano_defeated: {
    id: 'tyrano_defeated',
    era: 'BC_65M',
    speaker: '烈娜 (赤石部族戰士)',
    title: '原始霸主的降服',
    dialogue: `「霸龍低頭了！烈娜會教族人與巨獸和平相處。這顆古老紅寶石，送給你們！」

【因果蝴蝶效應觸發】中世紀誕生了傳奇龍騎士衛隊，全體暴擊率增加 15%！`,
    choices: [
      {
        text: '前往【未來機械廢土 (砂曆 2480 年)】',
        consequenceText: '你們向烈娜揮手告別，踏入了通往未來的光柱之中！',
        teleportEra: 'AD_2300',
        nextStepId: 'arrive_ad_2300',
      },
    ],
  },

  arrive_ad_2300: {
    id: 'arrive_ad_2300',
    era: 'AD_2300',
    speaker: '砂曆 2480 年 ‧ 命運交匯處',
    title: '第三章：廢墟與綠洲',
    dialogue: `這裡原本是人類文明在終焉降臨後的荒涼墳墓。如果你曾在原始時代種下種子，現在眼前將是一片遮天蔽日的生機神木，清泉流淌在生化穹頂之下！\n\n然而，廢棄工廠裡仍有機械失控的咆哮，沉睡的機器人 C-07 與超導地熱反應堆等待著你們的探索。`,
    isCustomActionAllowed: true,
    choices: [
      {
        text: '探索綠洲神木的核心，拔出沉睡數萬年的神兵【因果折光】！',
        consequenceText: '世界樹的枝幹輕柔地將一柄散發彩虹耀斑的長劍呈現在凱恩面前！【獲得因果折光 ‧ 聖劍，全體 HP 上限大幅增加！】',
        butterflyKey: 'seed_planted',
        rewardItem: 'potion',
        nextStepId: 'eden_explored',
      },
      {
        text: '修復工廠深處的超導地熱反應爐。',
        consequenceText: '伴隨一陣清脆的蜂鳴，龐大的純淨能量流注入大地，並順著時空奇點逆流至【時砂之庭】！全體戰鬥中每回合自動回復 MP！',
        butterflyKey: 'repair_generator',
        nextStepId: 'generator_fixed',
      },
      {
        text: '直面工廠失控的防禦核心機器人！',
        consequenceText: '沉睡的警報驟然尖叫，巨大的重裝機械守衛核心啟動了！',
        startBattleEnemyId: 'guardian_core_boss',
        nextStepId: 'robo_joined',
      },
    ],
  },

  eden_explored: {
    id: 'eden_explored',
    era: 'AD_2300',
    speaker: '未來倖存者領袖',
    title: '希望的種子',
    dialogue: `「感謝你們……這座在神木庇護下的綠洲是我們唯一能活下去的家園。傳說古代有英雄播下種子，原來傳說中的英雄正是你們！」`,
    choices: [
      {
        text: '啟程前往【時砂之庭 (∞)】，迎戰一切災難的源頭！',
        consequenceText: '帶著所有時代的信念與希望，時空之門在腳下展開，將隊伍送入時間的盡頭……',
        teleportEra: 'END_OF_TIME',
        nextStepId: 'arrive_end_of_time',
      },
    ],
  },

  generator_fixed: {
    id: 'generator_fixed',
    era: 'AD_2300',
    speaker: '薇洛 (蒸汽發明家)',
    title: '能源逆流成功',
    dialogue: `「地熱逆向超導中樞運轉正常！這些能量正為時砂之庭的星門環注入永久超空間動力，我們在戰鬥中再也不用擔心魔力匱乏了！」`,
    choices: [
      {
        text: '啟程前往【時砂之庭 (∞)】',
        consequenceText: '次元裂縫撕開，無垠的星海在你們眼前展開！',
        teleportEra: 'END_OF_TIME',
        nextStepId: 'arrive_end_of_time',
      },
    ],
  },

  robo_joined: {
    id: 'robo_joined',
    era: 'AD_2300',
    speaker: '齒輪 (Cog C-07)',
    title: '新的鋼鐵誓約',
    dialogue: `「偵測到友善生物……記憶庫重載完畢。我的編號是 C-07，大家可以叫我齒輪。感謝你們修復了我，我願作為你們的盾牌與重拳，一起守護這個世界的未來！」`,
    choices: [
      {
        text: '前往【時砂之庭 (∞)】，直面終焉！',
        consequenceText: '隊伍全員整裝待發，躍入時砂之庭的永恆維度！',
        teleportEra: 'END_OF_TIME',
        nextStepId: 'arrive_end_of_time',
      },
    ],
  },

  arrive_end_of_time: {
    id: 'arrive_end_of_time',
    era: 'END_OF_TIME',
    speaker: '時砂之庭 ‧ 沙漏守門人',
    title: '終章：時間盡頭的決斷',
    dialogue: `「歡迎來到時砂之庭，這裡堆積著所有時間流過後留下的沙。」沙漏守門人拄著發光的手杖說。「看那邊漆黑的裂口……深處寄宿著在各個時代啃食時間的怪物【噬時虛核】。

你們過去做出的每一次因果抉擇，都將化為斬斷命運的利刃。去吧，旅人們，修補這個世界的時間線！」`,
    isCustomActionAllowed: true,
    choices: [
      {
        text: '【全軍突擊】躍入漆黑裂口，迎戰噬時虛核！',
        consequenceText: '時空在瞬間坍縮！狂暴的星屑與宇宙黑洞中，巨大的虛無之核張開了吞噬光線的巨大裂口！最後的決戰爆發！',
        startBattleEnemyId: 'omega_core',
        nextStepId: 'omega_victory',
      },
      {
        text: '在星燈旁休整，完全回復隊伍的 HP 與 MP。',
        consequenceText: '溫暖的燈光拂過每位夥伴的心靈，體力與魔力完全回滿，狀態調整至巔峰！',
        rewardItem: 'potion',
        nextStepId: 'arrive_end_of_time',
      },
      {
        text: '返回各時代，完成尚未閉環的蝴蝶效應事件。',
        consequenceText: '利用星門環，你可以自由返回任何一個時代補全遺憾！',
        teleportEra: 'AD_1000',
        nextStepId: 'prologue',
      },
    ],
  },

  omega_victory: {
    id: 'omega_victory',
    era: 'END_OF_TIME',
    speaker: '時空的因果鐘聲',
    title: '尾聲：因果的誓約',
    dialogue: `伴隨著刺眼欲盲的聖光，噬時虛核化為漫天璀璨的星塵，被永久驅逐出歷史長河！\n\n破碎的時鐘指針重新開始轉動，五大時代的因果線在此刻編織成最美麗的彩虹。艾斯塔百年祭的鐘樓悠揚敲響，你們拯救了過去、現在與未來的所有生靈！`,
    choices: [
      {
        text: '見證歷史結局與榮譽畫卷',
        consequenceText: '時空的旅者們，你們的名字將銘刻在因果迴廊的永恆星宿之上！',
        nextStepId: 'arrive_end_of_time',
      },
    ],
  },
  ending_paradise_scene: {
    id: 'ending_paradise_scene',
    era: 'AD_2300',
    speaker: '結局一',
    title: '翠蔭綠洲與新世紀拂曉',
    dialogue: `噬時虛核碎成星塵的那一刻，三萬年前埋下的那顆種子，終於在時間的另一端長成了參天巨樹。

穹頂外不再下著酸雨。地熱中樞送出的暖流沿著樹根流遍整片大地，廢土上冒出第一片青草，倖存者們走出穹頂，第一次看見真正的天空。

艾斯塔百年祭的鐘聲越過四百年傳到這裡。凱恩和夥伴們登上薇洛改良的時光船，決定把每一個被拯救的時代，都親眼再看一次。`,
    choices: [
      {
        text: '回到時砂之庭（可前往「因果蝴蝶矩陣」查看結局畫卷）',
        consequenceText: '結局一已記錄在結局畫卷中。',
        nextStepId: 'arrive_end_of_time',
      },
    ],
  },

  ending_guardian_scene: {
    id: 'ending_guardian_scene',
    era: 'END_OF_TIME',
    speaker: '結局二',
    title: '時砂之庭的永恆守望者',
    dialogue: `噬時虛核消散了，時間重新開始流動——可是遠方的未來，依舊是一片灰色的廢土。

「總得有人留下來，看著這條時間線別再被啃食。」凱恩把劍插進白沙，在星燈旁坐了下來。薇洛想說些什麼，最後只是把自己的護目鏡留在他身邊。

（提示：回到過去種下「世界樹之種」、修復「深層地熱超導中樞」，未來就會有不一樣的結局。）`,
    choices: [
      {
        text: '回到時砂之庭（可前往「因果蝴蝶矩陣」查看結局畫卷）',
        consequenceText: '結局二已記錄在結局畫卷中。',
        nextStepId: 'arrive_end_of_time',
      },
    ],
  },

  ending_dino_scene: {
    id: 'ending_dino_scene',
    era: 'BC_65M',
    speaker: '結局三',
    title: '巨獸統治的大地',
    dialogue: `虛核的黑潮吞沒了隊伍。在意識消失前，凱恩看見歷史正被改寫——

熔岩霸龍從來沒有被馴服。牠的子孫佔據了整片大陸，赤石部族被迫離開故土，向冰原遷徙。沒有龍騎士守護的艾斯塔王國，晚了好幾百年才建立……

一陣熟悉的沙漏聲把隊伍拉回現實。星燈的光照著你們：這只是其中一條可能的歷史，還有機會改寫它。`,
    choices: [
      {
        text: '回到原始時代，挑戰熔岩霸龍改寫歷史',
        consequenceText: '星門環轉動，你們回到了三萬年前的火山大地。',
        teleportEra: 'BC_65M',
        nextStepId: 'prologue',
      },
      {
        text: '回到時砂之庭，重整隊伍再戰',
        consequenceText: '結局三已記錄在結局畫卷中。',
        nextStepId: 'arrive_end_of_time',
      },
    ],
  },

  ending_reunion_scene: {
    id: 'ending_reunion_scene',
    era: 'AD_1000',
    speaker: '結局四',
    title: '穿梭星空的重逢',
    dialogue: `一年後的百年蒸汽祭，薇洛的星門展台上多了一座永不熄滅的星界門扉。

烈娜帶著赤石部族的烤肉第一個衝出門來；瑟琳穿著禮服、跟在中世紀的龍騎士後面；齒輪從綠洲帶來一籃從沒見過的水果；就連一向獨來獨往的夜梟，也靠在酒館門口，難得地舉起了杯子。

六個人、五個時代，在同一片煙火底下乾杯。凱恩終於明白，他們一路拯救的，從來不只是時間。`,
    choices: [
      {
        text: '回到時砂之庭（可前往「因果蝴蝶矩陣」查看結局畫卷）',
        consequenceText: '結局四已記錄在結局畫卷中。',
        nextStepId: 'arrive_end_of_time',
      },
    ],
  },
};
