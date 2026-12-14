/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { EraId, Character, Enemy, InventoryItem, CausalityEvent, GameEnding, StoryChoice } from './types/game';
import { INITIAL_CHARACTERS } from './data/characters';
import { INITIAL_ITEMS } from './data/items';
import { ALL_ENEMIES } from './data/enemies';
import { ERAS_DATA } from './data/eras';
import { INITIAL_CAUSALITY_EVENTS, GAME_ENDINGS, REUNION_CAUSALITY_NEEDED } from './data/butterflyMatrix';
import { readSave } from './saveGame';
import { STORY_SCENARIOS } from './data/storyScenarios';
import { musicPlayer } from './audio/musicPlayer';
import { soundManager } from './audio/soundManager';

import { TopNav, ActiveTab } from './components/TopNav';
import { EraMapScreen } from './components/EraMapScreen';
import { BattleScreen } from './components/BattleScreen';
import { CausalityMatrixScreen } from './components/CausalityMatrixScreen';
import { PartyScreen } from './components/PartyScreen';
import { StoryDialogModal } from './components/StoryDialogModal';
import { GuideModal } from './components/GuideModal';

import { Sparkles, Compass, Swords, ShieldCheck, Heart, AlertCircle, RefreshCw } from 'lucide-react';
import { usePersistentState, clearSavesWithPrefix } from './usePersistentState';

export default function App() {
  // Game Core States
  const [currentEra, setCurrentEra] = usePersistentState<EraId>('hourglass-nexus-3d-save-v1:currentEra', 'AD_1000');
  const [activeTab, setActiveTab] = useState<ActiveTab>('story'); // Start on story/prologue to match user prompt!
  const [characters, setCharacters] = usePersistentState<Character[]>('hourglass-nexus-3d-save-v1:characters', INITIAL_CHARACTERS);
  const [activePartyIds, setActivePartyIds] = usePersistentState<string[]>('hourglass-nexus-3d-save-v1:activePartyIds', ['cross', 'lucca', 'marle']);
  const [inventory, setInventory] = usePersistentState<InventoryItem[]>('hourglass-nexus-3d-save-v1:inventory', INITIAL_ITEMS);
  const [causalityEvents, setCausalityEvents] = usePersistentState<CausalityEvent[]>('hourglass-nexus-3d-save-v1:causalityEvents', INITIAL_CAUSALITY_EVENTS);
  // 結局畫卷放在另一個存檔鍵：按「重新開始」不會清掉已達成的結局，才能一輪一輪收集
  const [endings, setEndings] = usePersistentState<GameEnding[]>(
    'hourglass-nexus-3d-records:endings',
    () => readSave<{ v: GameEnding[] }>('hourglass-nexus-3d-save-v1:endings')?.v ?? GAME_ENDINGS
  );
  // 打贏過至少一場戰鬥的夥伴（結局四條件）。舊存檔用「等級比初始高」推算。
  const [veterans, setVeterans] = usePersistentState<string[]>('hourglass-nexus-3d-save-v1:veterans', () =>
    characters
      .filter((c) => c.level > (INITIAL_CHARACTERS.find((i) => i.id === c.id)?.level ?? 1))
      .map((c) => c.id)
  );

  // Combat States
  const [isBattleActive, setIsBattleActive] = useState<boolean>(false);
  const [currentEnemy, setCurrentEnemy] = useState<Enemy | null>(null);

  // Story / Narrative States
  const [currentStoryStepId, setCurrentStoryStepId] = usePersistentState<string>('hourglass-nexus-3d-save-v1:currentStoryStepId', 'prologue');
  const [storyNotification, setStoryNotification] = useState<string | null>(null);

  // Audio & Display
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [scanlinesEnabled, setScanlinesEnabled] = useState<boolean>(false);
  // 遊戲說明：第一次進入時自動打開一次
  const [guideOpen, setGuideOpen] = useState<boolean>(() => {
    try { return localStorage.getItem('hourglass-nexus-3d:guideSeen') !== '1'; } catch { return false; }
  });
  const closeGuide = () => {
    setGuideOpen(false);
    try { localStorage.setItem('hourglass-nexus-3d:guideSeen', '1'); } catch { /* ignore */ }
  };

  // 遊戲開好後，在背景先下載 3D 戰場的程式與模型，第一場戰鬥就不用等
  useEffect(() => {
    const t = window.setTimeout(() => {
      import('./battle3d/Battle3D').catch(() => {});
    }, 1500);
    return () => window.clearTimeout(t);
  }, []);

  // Causality Flags
  const causalityFlags: Record<string, boolean> = causalityEvents.reduce((acc, evt) => {
    acc[evt.id] = evt.isCompleted;
    return acc;
  }, {} as Record<string, boolean>);

  // Compute Butterfly Active Perks
  const butterflyPerks = {
    comboDamageBoost: !!causalityFlags['dryad_rescue'],
    autoMpRegen: !!causalityFlags['repair_generator'],
    critRateBoost: !!causalityFlags['tame_tyrano'],
    damageReduction: !!causalityFlags['royal_treasury_seal'],
  };

  // 背景音樂：作者原創 mp3。主題曲為主；在「五大時代地圖」或戰鬥中換成當下時代的音樂（可在 🎵 選單切換播放方式）
  useEffect(() => {
    soundManager.stopBgm(); // 不再使用舊的合成器背景旋律
    const scene = activeTab === 'era_map' || activeTab === 'battle' || isBattleActive ? 'era' : 'theme';
    musicPlayer.setContext(currentEra, scene);
  }, [currentEra, isBattleActive, activeTab]);

  // Complete a causality butterfly event
  const triggerCausalityEvent = (eventId: string) => {
    setCausalityEvents((prev) =>
      prev.map((e) => {
        if (e.id === eventId && !e.isCompleted) {
          // Perk reward logic
          if (eventId === 'seed_planted') {
            // Boost all character max HPs
            setCharacters((cPrev) =>
              cPrev.map((c) => ({
                ...c,
                maxHp: c.maxHp + 40,
                hp: c.hp + 40,
              }))
            );
          }
          return { ...e, isCompleted: true };
        }
        return e;
      })
    );
  };

  // Start Battle helper
  const startBattleWith = (enemyId: string) => {
    const enemyTemplate = ALL_ENEMIES[enemyId] || ALL_ENEMIES['rift_beast'];
    setCurrentEnemy({ ...enemyTemplate });
    setIsBattleActive(true);
    setActiveTab('battle');
  };
  // 只在測試版本存在（正式版會被移除）：讓自動測試可以直接開打指定的敵人
  if (import.meta.env.VITE_TEST === '1') (window as unknown as { __startBattle?: (id: string) => void }).__startBattle = startBattleWith;

  // Handle Victory
  const handleVictory = (expYield: number, goldYield: number, enemyId: string) => {
    setIsBattleActive(false);
    setCurrentEnemy(null);

    setVeterans((prev) => Array.from(new Set([...prev, ...activePartyIds])));

    // Give EXP & potential level up
    setCharacters((prev) =>
      prev.map((c) => {
        if (activePartyIds.includes(c.id)) {
          const nextLevel = c.level + 1;
          return {
            ...c,
            level: nextLevel,
            maxHp: c.maxHp + 25,
            hp: c.maxHp + 25,
            maxMp: c.maxMp + 10,
            mp: c.maxMp + 10,
            atk: c.atk + 4,
            def: c.def + 3,
            magic: c.magic + 4,
            spd: c.spd + 1,
            atb: 50,
          };
        }
        return c;
      })
    );

    // If beat specific bosses, trigger causality or ending
    if (enemyId === 'tyrano_boss') {
      triggerCausalityEvent('tame_tyrano');
      setStoryNotification('🏆 擊敗熔岩霸龍！中世紀因此誕生龍騎士衛隊，全體暴擊率 +15%！');
    } else if (enemyId === 'yakra_boss') {
      triggerCausalityEvent('dryad_rescue');
      setStoryNotification('🏆 擊破偽裝主教千針蟲！解救森林精靈，百年祭獲得太陽之石，合體技威力 +30%！');
    } else if (enemyId === 'guardian_core_boss') {
      triggerCausalityEvent('repair_generator');
      setStoryNotification('🏆 奪回工廠主機，重啟超導反應爐！時砂之庭能量充盈，每回合自動回復 MP！');
    } else if (enemyId === 'omega_core') {
      // 結局判定：一／二擇一，四可同時達成（優先播放結局四）
      const allVeterans = Array.from(new Set([...veterans, ...activePartyIds]));
      const paradise = !!(causalityFlags['seed_planted'] && causalityFlags['repair_generator']);
      const reunion =
        characters.every((c) => allVeterans.includes(c.id)) &&
        causalityEvents.filter((e) => e.isCompleted).length >= REUNION_CAUSALITY_NEEDED;
      const unlockIds = [paradise ? 'ending_paradise' : 'ending_guardian', ...(reunion ? ['ending_reunion'] : [])];
      setEndings((ePrev) => ePrev.map((e) => (unlockIds.includes(e.id) ? { ...e, unlocked: true } : e)));
      const names = unlockIds.map((id) => GAME_ENDINGS.find((g) => g.id === id)?.title.split('：')[0]).join('、');
      setStoryNotification(`🌟 噬時虛核消散！時間線得救了——達成${names}！`);
      setCurrentStoryStepId(reunion ? 'ending_reunion_scene' : paradise ? 'ending_paradise_scene' : 'ending_guardian_scene');
      setActiveTab('story');
      return;
    }

    setActiveTab('era_map');
  };

  // Handle Defeat
  const handleDefeat = () => {
    const lostToOmega = currentEnemy?.id === 'omega_core';
    setIsBattleActive(false);
    setCurrentEnemy(null);
    // Revive party with 50% HP
    setCharacters((prev) =>
      prev.map((c) => ({
        ...c,
        status: 'alive',
        hp: Math.round(c.maxHp * 0.5),
        atb: 20,
      }))
    );
    // 結局三：還沒打倒熔岩霸龍就敗給噬時虛核
    if (lostToOmega && !causalityFlags['tame_tyrano']) {
      setEndings((ePrev) => ePrev.map((e) => (e.id === 'ending_dino_empire' ? { ...e, unlocked: true } : e)));
      setStoryNotification('🦖 達成結局三：巨獸統治的大地。隊伍在星燈旁甦醒，歷史還能改寫！');
      setCurrentStoryStepId('ending_dino_scene');
      setActiveTab('story');
      return;
    }
    setStoryNotification('💀 隊伍在時間震盪中甦醒，生命值已在時空餘波中微弱復原。');
    setActiveTab('era_map');
  };

  // Handle Use Item
  const handleUseItem = (itemId: string) => {
    setInventory((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, quantity: Math.max(0, item.quantity - 1) } : item))
    );
  };

  // Toggle active party (up to 3 characters)
  const handleToggleParty = (charId: string) => {
    if (activePartyIds.includes(charId)) {
      if (activePartyIds.length <= 1) return; // Must have at least 1 hero
      setActivePartyIds((prev) => prev.filter((id) => id !== charId));
    } else {
      if (activePartyIds.length >= 3) {
        // Replace last one
        setActivePartyIds((prev) => [...prev.slice(0, 2), charId]);
      } else {
        setActivePartyIds((prev) => [...prev, charId]);
      }
    }
  };

  // Story choice selected
  const handleStoryChoice = (choice: StoryChoice) => {
    if (choice.butterflyKey) {
      triggerCausalityEvent(choice.butterflyKey);
    }
    if (choice.rewardItem) {
      setInventory((prev) =>
        prev.map((it) => (it.id === choice.rewardItem ? { ...it, quantity: it.quantity + 2 } : it))
      );
    }
    if (choice.teleportEra) {
      soundManager.playTimeGateWarp();
      setCurrentEra(choice.teleportEra);
    }
    if (choice.startBattleEnemyId) {
      startBattleWith(choice.startBattleEnemyId);
      return;
    }
    if (choice.nextStepId && STORY_SCENARIOS[choice.nextStepId]) {
      setCurrentStoryStepId(choice.nextStepId);
    }
  };

  // Custom action handler (Option 4: 自訂行動)
  const handleCustomAction = (actionText: string) => {
    const lower = actionText.toLowerCase();

    if (
      lower.includes('砍') ||
      lower.includes('戰') ||
      lower.includes('劍') ||
      lower.includes('殺') ||
      lower.includes('打') ||
      lower.includes('魔物')
    ) {
      setStoryNotification(`⚔️ 【自訂行動反饋】你果斷展開作戰行動：「${actionText}」！迎擊異次元強敵！`);
      startBattleWith('rift_beast');
    } else if (
      lower.includes('傳送') ||
      lower.includes('調') ||
      lower.includes('薇洛') ||
      lower.includes('機器') ||
      lower.includes('頻率') ||
      lower.includes('準備')
    ) {
      setStoryNotification(`🔧 【自訂行動反饋】你與薇洛緊密配合調整次元頻率：「${actionText}」！獲得額外魔導乙太！`);
      setInventory((prev) =>
        prev.map((it) => (it.id === 'ether' ? { ...it, quantity: it.quantity + 2 } : it))
      );
      setCurrentEra('AD_600');
      setCurrentStoryStepId('arrive_ad_600_calibrated');
    } else if (
      lower.includes('跳') ||
      lower.includes('墜飾') ||
      lower.includes('墜飾') ||
      lower.includes('衝') ||
      lower.includes('追')
    ) {
      soundManager.playTimeGateWarp();
      setStoryNotification(`🌀 【自訂行動反饋】你抓準時機：「${actionText}」，毅然踏入時空門！`);
      setCurrentEra('AD_600');
      setCurrentStoryStepId('arrive_ad_600_direct');
    } else {
      // General creative action
      setStoryNotification(
        `✨ 【自訂行動反饋】你執行了：「${actionText}」！在沙漏墜飾的光芒激盪下，歷史產生了奇妙的因果漣漪！`
      );
      // If in prologue, advance to calibrated
      if (currentStoryStepId === 'prologue') {
        setCurrentEra('AD_600');
        setCurrentStoryStepId('arrive_ad_600_calibrated');
      }
    }
  };

  // Landmark Click from Era Map
  const handleSelectLandmark = (landmarkId: string, actionType: string) => {
    if (landmarkId === 'sacred_crater') {
      triggerCausalityEvent('seed_planted');
      setStoryNotification(
        '🌱 【因果改寫成功】在 三萬年前火山播下世界樹之種！砂曆 2480 年廢土已化為翠蔭綠洲！全體 HP 上限 +40！'
      );
      // 留在 3D 時代地圖，直接看到地標的改變（因果矩陣可從上方分頁查看）
    } else if (landmarkId === 'tyrano_lair') {
      startBattleWith('tyrano_boss');
    } else if (landmarkId === 'guardia_castle_past') {
      triggerCausalityEvent('royal_treasury_seal');
      setStoryNotification(
        '🏰 【因果改寫成功】加強王城寶庫封印而不私自開啟！四百年後百年祭寶庫將凝聚出【虹色鎧甲】(傷害減免 25%)！'
      );
      // 留在 3D 時代地圖，直接看到地標的改變（因果矩陣可從上方分頁查看）
    } else if (landmarkId === 'cathedral_shadows') {
      startBattleWith('yakra_boss');
    } else if (landmarkId === 'mystic_forest') {
      triggerCausalityEvent('dryad_rescue');
      setStoryNotification(
        '🌲 【因果改寫成功】解救迷霧修道院森林妖精！百年祭獲得太陽之石護身符，全體合體技威力 +30%！'
      );
      // 留在 3D 時代地圖，直接看到地標的改變（因果矩陣可從上方分頁查看）
    } else if (landmarkId === 'eden_oasis') {
      if (causalityFlags['seed_planted']) {
        setStoryNotification(
          '🌟 【命運神兵】你在世界樹核心拔出傳說聖劍【因果折光】！凱恩攻擊力大幅飆升！'
        );
        setCharacters((prev) =>
          prev.map((c) => (c.id === 'cross' ? { ...c, atk: c.atk + 20, maxHp: c.maxHp + 30 } : c))
        );
      } else {
        setStoryNotification('💨 這裡是一片酸雨肆虐的荒原。提示：先返回原始時代火山口種下世界樹種子！');
      }
    } else if (landmarkId === 'derelict_factory') {
      startBattleWith('guardian_core_boss');
    } else if (landmarkId === 'thermal_power_station') {
      triggerCausalityEvent('repair_generator');
      setStoryNotification(
        '⚡ 【因果改寫成功】修復超導地熱反應堆！能量逆流至時砂之庭，戰鬥中每回合自動回復 6 MP！'
      );
      // 留在 3D 時代地圖，直接看到地標的改變（因果矩陣可從上方分頁查看）
    } else if (landmarkId === 'omega_abyss') {
      startBattleWith('omega_core');
    } else if (landmarkId === 'eternal_streetlamp') {
      // Heal party
      setCharacters((prev) =>
        prev.map((c) => ({
          ...c,
          status: 'alive',
          hp: c.maxHp,
          mp: c.maxMp,
          atb: 100,
        }))
      );
      soundManager.playHeal();
      setStoryNotification('🏮 星燈的溫暖光芒完全回復了全體隊員的 HP 與 MP！');
    } else {
      // General explore / talk
      setCurrentStoryStepId(
        currentEra === 'AD_1000'
          ? 'prologue'
          : currentEra === 'AD_600'
          ? 'arrive_ad_600_direct'
          : currentEra === 'BC_65M'
          ? 'arrive_bc_65m'
          : currentEra === 'AD_2300'
          ? 'arrive_ad_2300'
          : 'arrive_end_of_time'
      );
      setActiveTab('story');
    }
  };

  const activePartyMembers = characters.filter((c) => activePartyIds.includes(c.id));
  const currentStory = STORY_SCENARIOS[currentStoryStepId] || STORY_SCENARIOS['prologue'];

  return (
    <div className={`min-h-screen bg-slate-950 text-slate-100 flex flex-col relative ${scanlinesEnabled ? 'scanlines-overlay' : ''}`}>
      {/* Top Bar Header */}
      <TopNav
        activeTab={activeTab}
        onTabChange={(tab) => {
          if (tab === 'battle' && !isBattleActive) {
            // Start a quick combat encounter if not in combat
            const enemyPool =
              currentEra === 'BC_65M'
                ? 'primal_dino'
                : currentEra === 'AD_600'
                ? 'shadow_gargoyle'
                : currentEra === 'AD_2300'
                ? 'mutant_spider'
                : 'rift_beast';
            startBattleWith(enemyPool);
          } else {
            setActiveTab(tab);
          }
        }}
        isBattleActive={isBattleActive}
        isMuted={isMuted}
        onToggleMute={() => {
          const nextMute = !isMuted;
          setIsMuted(nextMute);
          soundManager.setMuted(nextMute);
          musicPlayer.setAllMuted(nextMute);
        }}
        scanlinesEnabled={scanlinesEnabled}
        onToggleScanlines={() => setScanlinesEnabled(!scanlinesEnabled)}
        onOpenGuide={() => setGuideOpen(true)}
        onResetGame={() => {
          if (!window.confirm('確定要重新開始嗎？隊伍、道具、時代與劇情進度都會清除（已達成的結局畫卷會保留）。')) return;
          clearSavesWithPrefix('hourglass-nexus-3d-save-v1:');
          window.location.reload();
        }}
      />

      {/* Story / Causal Notification Banner */}
      {storyNotification && activeTab !== 'era_map' && (
        <div className="w-full max-w-5xl mx-auto px-4 pt-3">
          <div className="p-3 bg-amber-950/80 border border-amber-500/70 rounded-lg text-xs sm:text-sm font-mono text-amber-200 flex items-center justify-between shadow-lg animate-pulse">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{storyNotification}</span>
            </div>
            <button
              onClick={() => setStoryNotification(null)}
              className="text-xs text-amber-400 hover:text-white px-2 py-0.5 rounded border border-amber-600 font-bold ml-2 shrink-0"
            >
              確定
            </button>
          </div>
        </div>
      )}

      {/* Main Game Surface */}
      <main className="flex-1 w-full max-w-5xl mx-auto p-4 sm:p-6 flex flex-col gap-6">
        {/* VIEW 1: Story Dialogue & Narrative Matrix (Matches user's prompt!) */}
        {activeTab === 'story' && (
          <div className="flex flex-col gap-6">
            <StoryDialogModal
              step={currentStory}
              onSelectChoice={handleStoryChoice}
              onCustomAction={handleCustomAction}
            />

            {/* Quick Era Map & Action Shortcuts */}
            <div className="snes-window p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-mono text-slate-300">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-amber-400" />
                <span>
                  當前歷史節點：【{ERAS_DATA[currentEra].name} ‧ {ERAS_DATA[currentEra].timePeriod}】
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    soundManager.playCursor();
                    setActiveTab('era_map');
                  }}
                  className="px-3 py-1.5 bg-blue-900/80 hover:bg-blue-800 text-white rounded border border-blue-700"
                >
                  探索當前時代地圖 →
                </button>
                <button
                  onClick={() => {
                    soundManager.playCursor();
                    setActiveTab('causality');
                  }}
                  className="px-3 py-1.5 bg-amber-950/80 hover:bg-amber-900 text-amber-300 rounded border border-amber-600"
                >
                  查看蝴蝶因果矩陣 →
                </button>
              </div>
            </div>
          </div>
        )}

        {/* VIEW 2: 5 Eras Map & Timeline Traveling */}
        {activeTab === 'era_map' && (
          <EraMapScreen
            currentEra={currentEra}
            onSelectEra={(eraId) => {
              setCurrentEra(eraId);
              // Set appropriate story step
              if (eraId === 'BC_65M') setCurrentStoryStepId('arrive_bc_65m');
              else if (eraId === 'AD_600') setCurrentStoryStepId('arrive_ad_600_direct');
              else if (eraId === 'AD_1000') setCurrentStoryStepId('prologue');
              else if (eraId === 'AD_2300') setCurrentStoryStepId('arrive_ad_2300');
              else setCurrentStoryStepId('arrive_end_of_time');
            }}
            onSelectLandmark={handleSelectLandmark}
            causalityFlags={causalityFlags}
            partyIds={activePartyIds}
            notification={storyNotification}
            onDismissNotification={() => setStoryNotification(null)}
          />
        )}

        {/* VIEW 3: Active Time Battle (ATB) Combat Screen */}
        {activeTab === 'battle' && (
          <div>
            {currentEnemy ? (
              <BattleScreen
                party={activePartyMembers}
                enemy={currentEnemy}
                inventory={inventory}
                butterflyPerks={butterflyPerks}
                oasis={!!causalityFlags['seed_planted']}
                onVictory={handleVictory}
                onDefeat={handleDefeat}
                onFlee={() => {
                  setIsBattleActive(false);
                  setCurrentEnemy(null);
                  setActiveTab('era_map');
                }}
                onUseItem={handleUseItem}
              />
            ) : (
              <div className="snes-window p-8 text-center flex flex-col items-center justify-center gap-3">
                <Swords className="w-12 h-12 text-amber-400 animate-bounce" />
                <h3 className="text-xl font-bold text-white">目前無遭遇戰鬥</h3>
                <p className="text-xs text-slate-300 max-w-md">
                  可前往【五大時代地圖】挑戰時代首領，或在下方點擊進行一場遭遇戰！
                </p>
                <button
                  onClick={() => startBattleWith('rift_beast')}
                  className="mt-2 px-5 py-2.5 bg-red-700 hover:bg-red-600 text-white font-bold rounded-lg shadow-lg flex items-center gap-2 font-mono text-sm"
                >
                  <Swords className="w-4 h-4" /> 觸發次元遭遇戰 (ATB 戰鬥)
                </button>
              </div>
            )}
          </div>
        )}

        {/* VIEW 4: Causality Matrix & Butterfly Effect Tracker */}
        {activeTab === 'causality' && (
          <CausalityMatrixScreen
            events={causalityEvents}
            endings={GAME_ENDINGS.map((g) => ({ ...g, unlocked: !!endings.find((e) => e.id === g.id)?.unlocked }))}
            endingProgress={{
              ending_reunion: `目前進度：夥伴 ${characters.filter((c) => veterans.includes(c.id)).length}/${characters.length} 人打贏過戰鬥｜因果 ${causalityEvents.filter((e) => e.isCompleted).length}/5 項（需 ${REUNION_CAUSALITY_NEEDED} 項）`,
              ending_paradise: `目前進度：世界樹之種 ${causalityFlags['seed_planted'] ? '✓' : '✗'}｜深層地熱逆向超導 ${causalityFlags['repair_generator'] ? '✓' : '✗'}`,
              ending_dino_empire: causalityFlags['tame_tyrano'] ? '這一輪已打倒熔岩霸龍；想看這個結局，可按右上角 ↺ 重新開始一輪（已達成的結局會保留）' : '目前進度：熔岩霸龍尚未被打倒，條件可達成',
            }}
            onNavigateEra={(eraId) => {
              setCurrentEra(eraId);
              setActiveTab('era_map');
            }}
          />
        )}

        {/* VIEW 5: Party Roster & Tech Compendium */}
        {activeTab === 'party' && (
          <PartyScreen
            allCharacters={characters}
            activePartyIds={activePartyIds}
            onToggleActiveParty={handleToggleParty}
          />
        )}
      </main>

      <GuideModal open={guideOpen} onClose={closeGuide} />

      {/* Quiet Footer */}
      <footer className="w-full border-t border-blue-950/80 bg-slate-950 px-6 py-4 mt-auto">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-2 font-mono">
          <div className="flex items-center gap-2">
            <span>原創時空冒險 RPG</span>
            <span>·</span>
            <span>Original Time-Travel RPG</span>
          </div>
          <div>因果迴廊：沙漏旅人 ‧ Web Audio 16-bit Synthesizer & ATB Engine</div>
        </div>
      </footer>
    </div>
  );
}
