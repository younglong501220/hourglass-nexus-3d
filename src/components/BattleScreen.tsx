import React, { useState, useEffect, useRef, useMemo, useCallback, Suspense, lazy } from 'react';
import { INITIAL_CHARACTERS } from '../data/characters';
import { Character, Enemy, ComboTech, TechSkill, InventoryItem, BattleLogEntry } from '../types/game';
import { COMBO_TECHS } from '../data/techCombos';
import { soundManager } from '../audio/soundManager';
import { Sword, Flame, Shield, Sparkles, Wand2, Heart, Award, ArrowLeft } from 'lucide-react';
import type { BattleFx } from '../battle3d/Battle3D';
// 3D 戰場的程式較大，分開載入：遊戲先開起來，戰鬥畫面再補上
const Battle3D = lazy(() => import('../battle3d/Battle3D'));

interface BattleScreenProps {
  party: Character[];
  enemy: Enemy;
  inventory: InventoryItem[];
  butterflyPerks: {
    comboDamageBoost: boolean;
    autoMpRegen: boolean;
    critRateBoost: boolean;
    damageReduction: boolean;
  };
  onVictory: (exp: number, gold: number, enemyId: string) => void;
  onDefeat: () => void;
  onFlee: () => void;
  onUseItem: (itemId: string, targetCharId: string) => void;
  /** 2300 年已變成綠洲（三萬年前種下了世界樹） */
  oasis?: boolean;
}

interface FloatingText {
  id: string;
  text: string;
  type: 'damage' | 'heal' | 'critical' | 'tech';
  target: 'enemy' | string; // 'enemy' or charId
  x: number;
  y: number;
}

/** 沙漏之力：時空旅人操控敵人的時間流速（我方不受影響），讓選指令更從容 */
type BattleSpeed = 'normal' | 'slow' | 'slower' | 'wait';
const SPEEDS: { id: BattleSpeed; label: string; factor: number; hint: string }[] = [
  { id: 'normal', label: '時流正常', factor: 1, hint: '敵我都是原本的速度' },
  { id: 'slow', label: '時流遲緩', factor: 0.6, hint: '敵人的時間變慢為 60%，我方照常' },
  { id: 'slower', label: '時流凝滯', factor: 0.35, hint: '敵人的時間變慢為 35%，我方照常' },
  { id: 'wait', label: '時間靜止', factor: 1, hint: '有夥伴在等指令時，敵人的時間完全停住' },
];
const SPEED_KEY = 'hourglass-nexus-3d:battleSpeed';
function loadSpeed(): BattleSpeed {
  try {
    const v = localStorage.getItem(SPEED_KEY) as BattleSpeed | null;
    return v && SPEEDS.some((x) => x.id === v) ? v : 'slow';
  } catch {
    return 'slow';
  }
}

const shortName = (n: string) => n.split(' (')[0];
const ELEMENT_LABEL: Record<string, string> = { fire: '火', lightning: '雷', water: '水', shadow: '暗', physical: '物理' };

function Loading3D() {
  return (
    <div className="w-full h-[40svh] min-h-[250px] max-h-[460px] sm:h-[400px] flex flex-col items-center justify-center gap-2 text-amber-200 text-sm font-mono">
      <div className="w-10 h-10 border-4 border-amber-400/30 border-t-amber-300 rounded-full animate-spin" />
      載入 3D 戰場…
    </div>
  );
}

export const BattleScreen: React.FC<BattleScreenProps> = ({
  oasis = false,
  party: initialParty,
  enemy: initialEnemy,
  inventory,
  butterflyPerks,
  onVictory,
  onDefeat,
  onFlee,
  onUseItem,
}) => {
  const [party, setParty] = useState<Character[]>(() =>
    initialParty.map((c) => ({ ...c, atb: Math.min(100, c.atb) }))
  );
  const [enemy, setEnemy] = useState<Enemy>({ ...initialEnemy });
  const [battleLogs, setBattleLogs] = useState<BattleLogEntry[]>([
    {
      id: 'init_1',
      text: `⚠️ 遭遇強敵！【${initialEnemy.title} ‧ ${initialEnemy.name}】出現了！`,
      type: 'action',
      timestamp: Date.now(),
    },
    {
      id: 'init_2',
      text: `⚔️ 即時 ATB 戰鬥啟動！連攜合體技隨時待命！`,
      type: 'system',
      timestamp: Date.now() + 1,
    },
  ]);
  const [activeCharIndex, setActiveCharIndex] = useState<number | null>(null);
  const [actionMenu, setActionMenu] = useState<'main' | 'tech' | 'combo' | 'item'>('main');
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
  const [activeAnimEffect, setActiveAnimEffect] = useState<string | null>(null);
  const [isScreenShaking, setIsScreenShaking] = useState<boolean>(false);
  const [isBattleEnded, setIsBattleEnded] = useState<boolean>(false);
  const battleLoopRef = useRef<number | null>(null);
  // 3D 戰場的演出指令；每個指令回傳「打中的時間」，到時才扣血，畫面和數字才會對得上
  const fx = useRef<BattleFx>(null);
  const lastEnemyAct = useRef(0);
  const [speed, setSpeed] = useState<BattleSpeed>(loadSpeed);
  const [notice, setNotice] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const [hudFrac, setHudFrac] = useState(0.4);
  const [hudRight, setHudRight] = useState(0);
  if (import.meta.env.VITE_TEST === '1') (window as unknown as { __fx?: typeof fx }).__fx = fx;
  const afterHit = (ms: number, fn: () => void) => (ms > 0 ? window.setTimeout(fn, ms) : fn());
  const logContainerRef = useRef<HTMLDivElement>(null);

  // 背景音樂改由 musicPlayer（作者原創 mp3）負責，這裡只在離開戰鬥時停止戰鬥迴圈
  useEffect(() => {
    return () => {
      if (battleLoopRef.current) cancelAnimationFrame(battleLoopRef.current);
    };
  }, []);

  // 戰鬥開始時把整個戰場捲到畫面上，不用往下拉
  useEffect(() => {
    stageRef.current?.scrollIntoView({ block: 'start' });
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      latest.current.key(e);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // 量出下方指令區佔了多少高度，讓 3D 鏡頭把戰鬥畫面往上移，不被指令擋住
  useEffect(() => {
    const st = stageRef.current;
    const hud = hudRef.current;
    if (!st || !hud || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      if (hud.offsetWidth < st.offsetWidth * 0.75) {
        // 手機橫放：指令區在右邊
        setHudFrac(0);
        setHudRight(Math.round((hud.offsetWidth / Math.max(1, st.offsetWidth)) * 50) / 50);
      } else {
        const f = Math.min(0.62, Math.max(0, (hud.offsetHeight - 16) / Math.max(1, st.offsetHeight)));
        setHudFrac(Math.round(f * 50) / 50);
        setHudRight(0);
      }
    });
    ro.observe(st);
    ro.observe(hud);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 1800);
    return () => window.clearTimeout(t);
  }, [notice]);

  // Auto-scroll logs
  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [battleLogs]);

  const addLog = (text: string, type: BattleLogEntry['type']) => {
    setBattleLogs((prev) => [
      ...prev.slice(-30),
      { id: Math.random().toString(36).substring(2, 9), text, type, timestamp: Date.now() },
    ]);
  };

  const spawnFloating = (text: string, type: FloatingText['type'], target: 'enemy' | string) => {
    const newFloat: FloatingText = {
      id: Math.random().toString(36).substring(2, 9),
      text,
      type,
      target,
      x: (Math.random() - 0.5) * 40,
      y: (Math.random() - 0.5) * 30,
    };
    setFloatingTexts((prev) => [...prev, newFloat]);
    setTimeout(() => {
      setFloatingTexts((prev) => prev.filter((f) => f.id !== newFloat.id));
    }, 1200);
  };

  const triggerScreenShake = () => {
    setIsScreenShaking(true);
    setTimeout(() => setIsScreenShaking(false), 450);
  };

  // Main ATB Engine loop
  useEffect(() => {
    if (isBattleEnded) return;

    let lastTime = performance.now();

    const loop = (currentTime: number) => {
      const raw = Math.min(0.1, (currentTime - lastTime) / 1000);
      lastTime = currentTime;
      // 戰鬥速度只影響敵人：慢速／很慢讓敵人蓄力變慢；等待模式在有夥伴等指令時讓敵人停住。我方照常蓄力
      const someoneWaiting = party.some((c) => c.status === 'alive' && c.atb >= 100);
      const sp = SPEEDS.find((x) => x.id === speed)!;
      const dt = raw;
      const enemyDt = speed === 'wait' && someoneWaiting ? 0 : raw * sp.factor;

      // Update Party ATB
      setParty((prevParty) => {
        let soundPlayed = false;
        const updated = prevParty.map((char) => {
          if (char.status === 'ko') return { ...char, atb: 0 };
          if (char.atb >= 100) return char;

          const fillRate = (char.spd * 4.5);
          const nextAtb = Math.min(100, char.atb + fillRate * dt);
          if (nextAtb >= 100 && char.atb < 100 && !soundPlayed) {
            soundManager.playAtbReady();
            soundPlayed = true;
          }
          return { ...char, atb: nextAtb };
        });
        return updated;
      });

      // Update Enemy ATB & AI attack
      if (enemyDt > 0 && enemy.hp > 0 && enemy.atb >= 100 && currentTime - lastEnemyAct.current > 400) {
        // 敵人行動（放在狀態更新函式外面，避免同一回合被執行兩次）
        lastEnemyAct.current = currentTime;
        executeEnemyTurn();
        setEnemy((prevEnemy) => ({ ...prevEnemy, atb: 0 }));
      } else {
        setEnemy((prevEnemy) => {
          if (prevEnemy.hp <= 0 || prevEnemy.atb >= 100) return prevEnemy;
          return { ...prevEnemy, atb: Math.min(100, prevEnemy.atb + prevEnemy.spd * 3.8 * enemyDt) };
        });
      }

      battleLoopRef.current = requestAnimationFrame(loop);
    };

    battleLoopRef.current = requestAnimationFrame(loop);
    return () => {
      if (battleLoopRef.current) cancelAnimationFrame(battleLoopRef.current);
    };
  }, [isBattleEnded, party, enemy, speed]);

  // Set active ready character if none selected
  useEffect(() => {
    if (activeCharIndex === null) {
      const readyIdx = party.findIndex((c) => c.status === 'alive' && c.atb >= 100);
      if (readyIdx !== -1) {
        setActiveCharIndex(readyIdx);
        setActionMenu('main');
      }
    } else {
      const currentChar = party[activeCharIndex];
      if (!currentChar || currentChar.status === 'ko' || currentChar.atb < 100) {
        const nextReady = party.findIndex((c) => c.status === 'alive' && c.atb >= 100);
        setActiveCharIndex(nextReady !== -1 ? nextReady : null);
        setActionMenu('main');
      }
    }
  }, [party, activeCharIndex]);

  // Check victory / defeat conditions
  useEffect(() => {
    if (enemy.hp <= 0 && !isBattleEnded) {
      setIsBattleEnded(true);
      soundManager.playVictoryFanfare();
      addLog(`🏆 終極勝利！擊潰了【${enemy.name}】！獲得 ${enemy.expYield} 經驗值與 ${enemy.goldYield} 金幣！`, 'critical');
      setTimeout(() => {
        onVictory(enemy.expYield, enemy.goldYield, enemy.id);
      }, 2500);
    }

    const aliveAllies = party.filter((c) => c.status === 'alive');
    if (aliveAllies.length === 0 && !isBattleEnded) {
      setIsBattleEnded(true);
      addLog(`💀 全隊陣亡……時空指針陷入了死寂。`, 'damage');
      setTimeout(() => {
        onDefeat();
      }, 2500);
    }
  }, [enemy.hp, party, isBattleEnded]);

  // Enemy Action Execution
  const executeEnemyTurn = () => {
    const aliveAllies = party.filter((c) => c.status === 'alive');
    if (aliveAllies.length === 0 || enemy.hp <= 0) return;

    // Pick random action
    const action = enemy.actions[Math.floor(Math.random() * enemy.actions.length)];
    // Pick random target
    const target = aliveAllies[Math.floor(Math.random() * aliveAllies.length)];

    let damage = Math.round(action.damage * (0.85 + Math.random() * 0.3) - target.def * 0.5);
    if (butterflyPerks.damageReduction) {
      damage = Math.round(damage * 0.75); // Rainbow Mail perk
    }
    damage = Math.max(10, damage);

    if (action.dialogue) {
      addLog(`💬 ${enemy.name}: ${action.dialogue}`, 'action');
    }

    const hitMs = fx.current?.enemyAttack(target.id, damage, action.type === 'tech', action.element) ?? 0;
    afterHit(hitMs, () => {
    soundManager.playSlash();
    addLog(`💥 ${enemy.name} 使出【${action.name}】，重創 ${target.name} 造成 ${damage} 點傷害！`, 'damage');

    setParty((prev) =>
      prev.map((c) => {
        if (c.id !== target.id) return c;
        const newHp = Math.max(0, c.hp - damage);
        return {
          ...c,
          hp: newHp,
          status: newHp === 0 ? 'ko' : 'alive',
          atb: newHp === 0 ? 0 : c.atb,
        };
      })
    );
    });
  };

  // Player Standard Attack
  const handleAttack = () => {
    if (activeCharIndex === null) return;
    const actor = party[activeCharIndex];
    if (!actor || actor.atb < 100) return;

    const isCrit = Math.random() < (butterflyPerks.critRateBoost ? 0.35 : 0.15);
    let damage = Math.round((actor.atk * 1.6 - enemy.def * 0.4) * (0.9 + Math.random() * 0.2));
    if (isCrit) damage = Math.round(damage * 1.7);
    damage = Math.max(15, damage);

    const hitMs = fx.current?.heroAttack(actor.id, damage, isCrit) ?? 0;
    afterHit(hitMs, () => {
      soundManager.playSlash();
      setEnemy((prev) => ({ ...prev, hp: Math.max(0, prev.hp - damage) }));
    });
    addLog(
      `🗡️ ${actor.name} 迅捷拔刀揮砍，${isCrit ? '【致命一擊！】' : ''}對 ${enemy.name} 造成 ${damage} 點傷害！`,
      isCrit ? 'critical' : 'action'
    );

    // Reset actor ATB & auto MP regen if unlocked
    setParty((prev) =>
      prev.map((c, idx) => {
        if (idx !== activeCharIndex) return c;
        const mpBonus = butterflyPerks.autoMpRegen ? 6 : 0;
        return { ...c, atb: 0, mp: Math.min(c.maxMp, c.mp + mpBonus) };
      })
    );

    setActionMenu('main');
    setActiveCharIndex(null);
  };

  // Player Single Tech Skill
  const handleSingleTech = (skill: TechSkill) => {
    if (activeCharIndex === null) return;
    const actor = party[activeCharIndex];
    if (!actor || actor.mp < skill.mpCost || actor.atb < 100) return;

    // Deduct MP & reset ATB
    setParty((prev) =>
      prev.map((c, idx) => (idx === activeCharIndex ? { ...c, mp: c.mp - skill.mpCost, atb: 0 } : c))
    );

    if (skill.healAmount && skill.healAmount > 0) {
      soundManager.playHeal();

      // Heal target
      if (skill.target === 'ally_all') {
        const healTargets = party.filter((c) => c.status !== 'ko').map((c) => ({ id: c.id, amount: skill.healAmount || 0 }));
        const healMs = fx.current?.heroHeal(actor.id, healTargets) ?? 0;
        afterHit(healMs, () =>
        setParty((prev) =>
          prev.map((c) => {
            if (c.status === 'ko') return c;
            const newHp = Math.min(c.maxHp, c.hp + (skill.healAmount || 0));
            return { ...c, hp: newHp };
          })
        ));
        addLog(`✨ ${actor.name} 詠唱【${skill.name}】，全體隊員沐浴在聖光中回復生命！`, 'heal');
      } else {
        // Ally single: lowest HP
        const aliveAllies = party.filter((c) => c.status === 'alive');
        aliveAllies.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
        const target = aliveAllies[0] || actor;
        const healMs = fx.current?.heroHeal(actor.id, [{ id: target.id, amount: skill.healAmount || 0 }]) ?? 0;
        afterHit(healMs, () =>
        setParty((prev) =>
          prev.map((c) => {
            if (c.id !== target.id) return c;
            const newHp = Math.min(c.maxHp, c.hp + (skill.healAmount || 0));
            return { ...c, hp: newHp };
          })
        ));
        addLog(`✨ ${actor.name} 對 ${target.name} 施展【${skill.name}】，回復 ${skill.healAmount} 點生命！`, 'heal');
      }
    } else {
      // Offensive tech
      let dmg = Math.round((actor.magic * 1.5 + actor.atk * 0.8) * skill.damageMultiplier);
      if (enemy.elementalWeakness === skill.element) {
        dmg = Math.round(dmg * 1.5);
        addLog(`⚡ 屬性弱點暴擊！火花迸發！`, 'critical');
      }
      dmg = Math.max(25, dmg);

      addLog(`🔥 ${actor.name} 發動特技【${skill.name}】，狂轟 ${enemy.name} 造成 ${dmg} 點傷害！`, 'action');
      const techMs = fx.current?.heroTech(actor.id, skill.element, dmg) ?? 0;
      afterHit(techMs, () => {
        if (skill.element === 'fire') soundManager.playFire();
        else if (skill.element === 'lightning') soundManager.playLightning();
        else soundManager.playSlash();
        setEnemy((prev) => ({ ...prev, hp: Math.max(0, prev.hp - dmg) }));
      });
    }

    setActionMenu('main');
    setActiveCharIndex(null);
  };

  // Player Dual / Triple Combo Tech
  const handleComboTech = (combo: ComboTech) => {
    // Check all required chars are alive, ready, and have MP
    const requiredChars = party.filter((c) => combo.requiredCharacterIds.includes(c.id));
    if (requiredChars.length !== combo.requiredCharacterIds.length) return;

    for (const c of requiredChars) {
      if (c.status !== 'alive' || c.atb < 95) return;
      const cost = combo.mpCosts[c.id] || 0;
      if (c.mp < cost) return;
    }

    // Deduct MP & reset ATB for ALL participating characters
    setParty((prev) =>
      prev.map((c) => {
        if (combo.requiredCharacterIds.includes(c.id)) {
          const cost = combo.mpCosts[c.id] || 0;
          return { ...c, mp: c.mp - cost, atb: 0 };
        }
        return c;
      })
    );

    // Calculate massive combo damage
    const totalPower = requiredChars.reduce((sum, c) => sum + c.magic * 1.3 + c.atk, 0);
    let comboDmg = Math.round(totalPower * combo.damageMultiplier);
    if (butterflyPerks.comboDamageBoost) {
      comboDmg = Math.round(comboDmg * 1.3); // Sun Stone perk
    }

    const comboMs = fx.current?.combo(combo.requiredCharacterIds, comboDmg, combo.type === 'triple') ?? 0;
    soundManager.playLightning();
    afterHit(comboMs, () => {
      soundManager.playFire();
      setEnemy((prev) => ({ ...prev, hp: Math.max(0, prev.hp - comboDmg) }));
    });
    addLog(
      `⚡✨ 【${combo.type === 'triple' ? '三人終極奧義' : '二人連攜合體技'}：${combo.name}】！`,
      'combo'
    );
    addLog(`> ${combo.description}`, 'combo');
    addLog(`> 爆發出撕裂維度的耀目光芒，對 ${enemy.name} 造成 ${comboDmg} 點毀滅性傷害！`, 'critical');

    setActionMenu('main');
    setActiveCharIndex(null);
  };

  // Defend action
  const handleDefend = () => {
    if (activeCharIndex === null) return;
    const actor = party[activeCharIndex];
    if (!actor) return;

    soundManager.playSelect();
    fx.current?.defend(actor.id);
    addLog(`🛡️ ${actor.name} 擺出嚴密防禦姿態，降低下一次受到的傷害！`, 'action');
    setParty((prev) =>
      prev.map((c, idx) => (idx === activeCharIndex ? { ...c, atb: 35, def: c.def + 8 } : c))
    );
    setActionMenu('main');
    setActiveCharIndex(null);
  };

  // Item usage in battle
  const handleItemUse = (item: InventoryItem) => {
    if (item.quantity <= 0) return;
    soundManager.playHeal();

    if (item.revive) {
      // Find first dead character
      const deadChar = party.find((c) => c.status === 'ko');
      if (deadChar) {
        setParty((prev) =>
          prev.map((c) =>
            c.id === deadChar.id
              ? { ...c, status: 'alive', hp: Math.round(c.maxHp * 0.5), atb: 30 }
              : c
          )
        );
        fx.current?.revive(deadChar.id);
        addLog(`🪶 使用【${item.name}】，${deadChar.name} 逆轉因果重返戰場！`, 'heal');
      } else {
        addLog(`沒有處於倒下狀態的隊友！`, 'system');
        return;
      }
    } else if (item.healHp) {
      // Heal active actor or lowest HP
      const target = party.find((c) => c.status === 'alive') || party[0];
      setParty((prev) =>
        prev.map((c) =>
          c.id === target.id
            ? { ...c, hp: Math.min(c.maxHp, c.hp + (item.healHp || 0)) }
            : c
        )
      );
      fx.current?.useItem(party[activeCharIndex ?? 0]?.id || target.id, target.id, `+${item.healHp}`);
      addLog(`🧪 使用【${item.name}】，${target.name} 回復了 ${item.healHp} HP！`, 'heal');
    } else if (item.healMp) {
      const target = party.find((c) => c.status === 'alive') || party[0];
      setParty((prev) =>
        prev.map((c) =>
          c.id === target.id
            ? { ...c, mp: Math.min(c.maxMp, c.mp + (item.healMp || 0)) }
            : c
        )
      );
      fx.current?.useItem(party[activeCharIndex ?? 0]?.id || target.id, target.id, `+${item.healMp} MP`);
      addLog(`🧪 使用【${item.name}】，${target.name} 回復了 ${item.healMp} MP！`, 'heal');
    }

    if (activeCharIndex !== null) {
      setParty((prev) =>
        prev.map((c, idx) => (idx === activeCharIndex ? { ...c, atb: 0 } : c))
      );
    }
    onUseItem(item.id, party[activeCharIndex || 0]?.id || '');
    setActionMenu('main');
    setActiveCharIndex(null);
  };

  // Find available combos for current party state
  const availableCombos = COMBO_TECHS.filter((combo) => {
    const requiredChars = party.filter((c) => combo.requiredCharacterIds.includes(c.id));
    if (requiredChars.length !== combo.requiredCharacterIds.length) return false;
    return requiredChars.every((c) => {
      const cost = combo.mpCosts[c.id] || 0;
      return c.status === 'alive' && c.atb >= 95 && c.mp >= cost;
    });
  });

  const activeChar = activeCharIndex !== null ? party[activeCharIndex] : null;
  const speedInfo = SPEEDS.find((x) => x.id === speed)!;
  const cycleSpeed = () => {
    const next = SPEEDS[(SPEEDS.findIndex((x) => x.id === speed) + 1) % SPEEDS.length];
    setSpeed(next.id);
    try { localStorage.setItem(SPEED_KEY, next.id); } catch { /* ignore */ }
    soundManager.playCursor();
    setNotice(`⏳ 沙漏之力：${next.label}（${next.hint}）`);
  };
  const openMenu = (m: 'tech' | 'combo' | 'item') => {
    if (!activeChar) return;
    soundManager.playSelect();
    setActionMenu(m);
  };
  /** 點夥伴（畫面上或狀態卡）：蓄滿了就立刻換成他的指令 */
  const selectHero = (idx: number) => {
    const c = party[idx];
    if (!c) return;
    if (c.status === 'alive' && c.atb >= 100) {
      soundManager.playCursor();
      setActiveCharIndex(idx);
      setActionMenu('main');
      setNotice(null);
    } else {
      setNotice(c.status === 'ko' ? `${shortName(c.name)} 倒下了，可以用鳳凰之羽復活` : `${shortName(c.name)} 還在蓄力（${Math.floor(c.atb)}%）`);
    }
  };
  // 3D 畫面的點擊與鍵盤：用 ref 拿到最新狀態，函式本身不變，3D 場景就不用每格重畫
  const latest = useRef({ hero: (_id: string) => {}, enemy: () => {}, key: (_e: KeyboardEvent) => {} });
  latest.current = {
    hero: (id) => selectHero(party.findIndex((c) => c.id === id)),
    enemy: () => {
      if (activeChar && actionMenu === 'main') handleAttack();
      else if (!activeChar) setNotice('先等一位夥伴蓄滿 ATB');
    },
    key: (e) => {
      const k = e.key.toLowerCase();
      if (['1', '2', '3'].includes(k)) return selectHero(+k - 1);
      if (k === 'escape') return setActionMenu('main');
      if (!activeChar || actionMenu !== 'main') return;
      if (k === 'a') handleAttack();
      else if (k === 's') openMenu('tech');
      else if (k === 'c') openMenu('combo');
      else if (k === 'i') openMenu('item');
      else if (k === 'd') handleDefend();
    },
  };
  const onHeroClick = useCallback((id: string) => latest.current.hero(id), []);
  const onEnemyClick = useCallback(() => latest.current.enemy(), []);

  const partyKey = party.map((c) => c.id + ':' + c.status).join(',');
  const party3d = useMemo(() => party.map((c) => ({ id: c.id, status: c.status })), [partyKey]);
  const readyKey = party.filter((c) => c.status === 'alive' && c.atb >= 100).map((c) => c.id).join(',');
  const readyIds = useMemo(() => (readyKey ? readyKey.split(',') : []), [readyKey]);

  return (
    <div
      className={`relative w-full max-w-5xl mx-auto flex flex-col gap-2 sm:gap-4 p-1 sm:p-4 rounded-xl select-none transition-transform duration-75 ${
        isScreenShaking ? 'translate-x-1 -translate-y-1' : ''
      }`}
    >
      {/* 一個畫面看完整場戰鬥：3D 戰場在上，隊伍狀態與指令疊在下方 */}
      <div
        ref={stageRef}
        className="b3d-stage relative w-full snes-window overflow-hidden p-0 scroll-mt-[118px] md:scroll-mt-[72px] h-[calc(100svh-122px)] md:h-[calc(100svh-84px)] min-h-[460px] max-h-[820px]"
      >
        <Suspense fallback={<Loading3D />}>
          <Battle3D
            ref={fx}
            className="absolute inset-0"
            era={enemy.era}
            oasis={oasis}
            party={party3d}
            enemyId={enemy.id}
            enemyDead={enemy.hp <= 0}
            readyIds={readyIds}
            selectedId={activeChar?.id ?? null}
            outcome={isBattleEnded ? (enemy.hp <= 0 ? 'victory' : 'defeat') : null}
            bottomInset={hudFrac}
            rightInset={hudRight}
            onHeroClick={onHeroClick}
            onEnemyClick={onEnemyClick}
          />
        </Suspense>

        {/* 上方：敵人名稱、血條、最新戰況 */}
        <div className="b3d-top pointer-events-none absolute inset-x-0 top-0 p-2 sm:p-3 bg-gradient-to-b from-slate-950/85 to-transparent">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] text-amber-300 font-semibold tracking-wider truncate">{enemy.title}</div>
              <h2 className="text-base sm:text-xl font-bold text-white flex items-center gap-2 drop-shadow">
                <span className="truncate">{enemy.name}</span>
                {enemy.isBoss && (
                  <span className="text-[10px] px-1.5 py-0.5 bg-red-950/90 border border-red-500 text-red-300 rounded font-normal shrink-0">BOSS</span>
                )}
              </h2>
              {enemy.elementalWeakness && (
                <div className="text-[11px] text-amber-200/90 font-mono">弱點：{ELEMENT_LABEL[enemy.elementalWeakness] || enemy.elementalWeakness}</div>
              )}
            </div>
            <div className="w-40 sm:w-64 bg-slate-950/75 p-2 rounded border border-slate-700/80">
              <div className="flex justify-between text-[11px] font-mono mb-0.5">
                <span className="text-slate-300">HP</span>
                <span className="text-red-300 font-bold tabular-nums">{enemy.hp} / {enemy.maxHp}</span>
              </div>
              <div className="w-full bg-slate-900 h-2.5 rounded-full overflow-hidden border border-slate-800">
                <div className="bg-gradient-to-r from-red-600 to-rose-400 h-full transition-all duration-300" style={{ width: `${Math.max(0, (enemy.hp / enemy.maxHp) * 100)}%` }} />
              </div>
              <div className="w-full bg-slate-900 h-1 rounded-full overflow-hidden mt-1.5">
                <div className="bg-yellow-400 h-full" style={{ width: `${enemy.atb}%` }} />
              </div>
            </div>
          </div>
          {battleLogs.length > 0 && (
            <div key={battleLogs[battleLogs.length - 1].id} className="mt-1 text-[11px] sm:text-xs text-slate-100/90 drop-shadow line-clamp-1 animate-[fadeIn_0.3s_ease-out]">
              {battleLogs[battleLogs.length - 1].text}
            </div>
          )}
          {butterflyPerks.comboDamageBoost && (
            <div className="mt-1 inline-flex text-[10px] text-amber-300 items-center gap-1 font-semibold bg-slate-950/70 px-1.5 py-0.5 rounded">
              <Sparkles className="w-3 h-3" /> 太陽之石：合體技 +30%
            </div>
          )}
        </div>

        {/* 下方：隊伍狀態（點選切換角色）＋ 行動指令 */}
        <div ref={hudRef} className="b3d-hud absolute inset-x-0 bottom-0 px-1.5 pb-1.5 pt-5 sm:px-2 sm:pb-2 bg-gradient-to-t from-slate-950/95 via-slate-950/85 to-transparent">
          <div className="b3d-hud-row flex flex-col md:flex-row gap-1.5 sm:gap-2 max-w-5xl mx-auto">
            <div className="b3d-hud-party grid grid-cols-3 md:grid-cols-1 gap-1.5 md:w-[38%]">
              {party.map((char, idx) => {
                const isReady = char.status === 'alive' && char.atb >= 100;
                const isSelected = activeCharIndex === idx;
                const ko = char.status === 'ko';
                return (
                  <button
                    key={char.id}
                    onClick={() => selectHero(idx)}
                    className={`text-left rounded-md border-2 px-1.5 py-1 sm:px-2 transition-colors ${
                      isSelected
                        ? 'border-amber-400 bg-amber-950/70 shadow-[0_0_12px_rgba(245,158,11,0.45)]'
                        : isReady
                        ? 'border-sky-400 bg-blue-950/80'
                        : 'border-slate-700 bg-slate-950/75'
                    } ${ko ? 'opacity-60' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs font-bold text-white">
                      <span className="truncate">
                        {isSelected && <span className="text-amber-300">▶ </span>}
                        {shortName(char.name)}
                        <span className="hidden md:inline text-slate-400 font-normal"> Lv.{char.level}</span>
                      </span>
                      <span className={`text-[9px] sm:text-[10px] font-mono ${ko ? 'text-red-400' : isReady ? 'text-amber-300 animate-pulse' : 'text-slate-400'}`}>
                        {ko ? '倒下' : isReady ? 'READY' : `${Math.floor(char.atb)}%`}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 mt-0.5">
                      <div className="flex-1 bg-slate-900 h-1.5 sm:h-2 rounded-full overflow-hidden">
                        <div className={`h-full ${char.hp <= char.maxHp * 0.25 ? 'bg-red-500' : 'bg-emerald-500'}`} style={{ width: `${Math.max(0, (char.hp / char.maxHp) * 100)}%` }} />
                      </div>
                      <span className={`text-[9px] sm:text-[10px] font-mono tabular-nums ${char.hp <= char.maxHp * 0.25 ? 'text-red-300' : 'text-slate-200'}`}>
                        {char.hp}<span className="hidden sm:inline">/{char.maxHp}</span>
                      </span>
                    </div>
                    <div className="flex items-center gap-1 mt-0.5">
                      <div className="flex-1 bg-slate-900 h-1 rounded-full overflow-hidden">
                        <div className="bg-sky-400 h-full" style={{ width: `${Math.max(0, (char.mp / char.maxMp) * 100)}%` }} />
                      </div>
                      <span className="text-[9px] sm:text-[10px] font-mono tabular-nums text-sky-300">{char.mp}</span>
                    </div>
                    <div className="w-full bg-slate-900 h-1 rounded-full overflow-hidden mt-1">
                      <div className={`h-full ${isReady ? 'bg-amber-300' : 'bg-cyan-500'}`} style={{ width: `${char.atb}%` }} />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex-1 min-w-0 rounded-lg border border-blue-700/70 bg-slate-950/85 p-1.5 sm:p-2">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className={`text-[11px] sm:text-xs font-bold truncate ${notice ? 'text-amber-200' : activeChar ? 'text-amber-300' : 'text-slate-400'}`}>
                  {notice || (activeChar ? `▶ ${shortName(activeChar.name)} 的行動` : '⏳ 等待夥伴蓄滿 ATB…')}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {actionMenu !== 'main' && (
                    <button
                      onClick={() => {
                        soundManager.playCursor();
                        setActionMenu('main');
                      }}
                      className="text-[11px] text-slate-200 flex items-center gap-1 px-2 py-1 bg-blue-950/80 rounded border border-blue-800"
                    >
                      <ArrowLeft className="w-3 h-3" /> 返回
                    </button>
                  )}
                  <button
                    onClick={cycleSpeed}
                    title={`沙漏之力：${speedInfo.label}——${speedInfo.hint}（點一下切換）`}
                    className={`text-[11px] px-2 py-1 rounded border font-bold ${speed === 'normal' ? 'border-slate-600 text-slate-300 bg-slate-900' : 'border-emerald-500/70 text-emerald-200 bg-emerald-950/60'}`}
                  >
                    ⏳ {speedInfo.label}
                  </button>
                </div>
              </div>

              {actionMenu === 'main' && (
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { label: '攻擊', icon: <Sword className="w-4 h-4 text-amber-300" />, on: handleAttack, key: 'A' },
                    { label: '特技', icon: <Flame className="w-4 h-4 text-orange-400" />, on: () => openMenu('tech'), key: 'S' },
                    { label: '合體技', icon: <Sparkles className="w-4 h-4 text-yellow-300" />, on: () => openMenu('combo'), key: 'C', badge: availableCombos.length },
                    { label: '道具', icon: <Heart className="w-4 h-4 text-rose-400" />, on: () => openMenu('item'), key: 'I' },
                    { label: '防禦', icon: <Shield className="w-4 h-4 text-blue-300" />, on: handleDefend, key: 'D' },
                  ].map((b) => (
                    <button
                      key={b.label}
                      disabled={!activeChar}
                      onClick={b.on}
                      className="relative min-h-[44px] px-2 rounded-md border border-blue-700/80 bg-blue-950/80 hover:bg-blue-900 hover:border-amber-400 disabled:opacity-40 disabled:hover:border-blue-700/80 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5"
                    >
                      {b.icon}
                      <span>{b.label}</span>
                      <span className="hidden lg:inline text-[10px] text-slate-500 font-mono">{b.key}</span>
                      {!!b.badge && (
                        <span className="absolute -top-1.5 -right-1 text-[10px] px-1.5 bg-amber-500 text-slate-950 rounded-full font-black">{b.badge}</span>
                      )}
                    </button>
                  ))}
                  <button
                    onClick={() => {
                      soundManager.playSelect();
                      onFlee();
                    }}
                    className="min-h-[44px] px-2 rounded-md border border-slate-700 bg-slate-900/80 hover:bg-slate-800 text-slate-300 text-xs sm:text-sm font-semibold"
                  >
                    🏃 撤退
                  </button>
                </div>
              )}

              {actionMenu === 'tech' && activeChar && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[34svh] md:max-h-40 overflow-y-auto pr-0.5">
                  {activeChar.skills.map((skill) => {
                    const canAfford = activeChar.mp >= skill.mpCost;
                    return (
                      <button
                        key={skill.id}
                        disabled={!canAfford}
                        onClick={() => handleSingleTech(skill)}
                        className="min-h-[44px] px-2 py-1 rounded border text-left flex items-center justify-between gap-2 bg-blue-950/90 hover:bg-blue-900 border-blue-700 text-white disabled:bg-slate-950/80 disabled:border-slate-800 disabled:text-slate-600"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-xs truncate">
                            {skill.name} <span className="text-[10px] text-amber-300">{ELEMENT_LABEL[skill.element] || ''}</span>
                          </div>
                          <div className="text-[10px] text-slate-400 line-clamp-1">{skill.description}</div>
                        </div>
                        <div className="text-[11px] font-mono font-bold text-sky-300 whitespace-nowrap">{skill.mpCost} MP</div>
                      </button>
                    );
                  })}
                </div>
              )}

              {actionMenu === 'combo' && activeChar && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[34svh] md:max-h-40 overflow-y-auto pr-0.5">
                  {COMBO_TECHS.filter((combo) => combo.requiredCharacterIds.includes(activeChar.id)).map((combo) => {
                    const isAvailable = availableCombos.some((c) => c.id === combo.id);
                    return (
                      <button
                        key={combo.id}
                        disabled={!isAvailable}
                        onClick={() => handleComboTech(combo)}
                        className={`min-h-[44px] px-2 py-1 rounded border text-left ${
                          isAvailable
                            ? 'bg-amber-950/70 hover:bg-amber-900/80 border-amber-500 text-amber-100'
                            : 'bg-slate-950/80 border-slate-800 text-slate-500'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-xs truncate">{combo.name.split(' (')[0]}</span>
                          <span className={`text-[10px] font-bold whitespace-nowrap ${isAvailable ? 'text-emerald-300' : 'text-slate-500'}`}>
                            {isAvailable ? '可發動' : '未就緒'}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {combo.requiredCharacterIds.map((id) => shortName(INITIAL_CHARACTERS.find((c) => c.id === id)?.name || id)).join('＋')}
                          {combo.type === 'triple' ? '・三人奧義' : ''}
                        </div>
                      </button>
                    );
                  })}
                  {COMBO_TECHS.filter((combo) => combo.requiredCharacterIds.includes(activeChar.id)).length === 0 && (
                    <div className="text-xs text-slate-400 p-2">這位夥伴目前沒有合體技。</div>
                  )}
                </div>
              )}

              {actionMenu === 'item' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[34svh] md:max-h-40 overflow-y-auto pr-0.5">
                  {inventory
                    .filter((item) => item.type === 'consumable')
                    .map((item) => (
                      <button
                        key={item.id}
                        disabled={item.quantity <= 0}
                        onClick={() => handleItemUse(item)}
                        className="min-h-[44px] px-2 py-1 rounded border text-left flex items-center justify-between gap-2 bg-blue-950/90 hover:bg-blue-900 border-blue-700 text-white disabled:bg-slate-950 disabled:border-slate-800 disabled:text-slate-600"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-xs truncate">{item.name}</div>
                          <div className="text-[10px] text-slate-400 line-clamp-1">{item.description}</div>
                        </div>
                        <div className="text-[11px] font-mono font-bold text-amber-300">x{item.quantity}</div>
                      </button>
                    ))}
                </div>
              )}

              {actionMenu === 'main' && (
                <div className="hidden md:block mt-1.5 text-[10px] text-slate-500 truncate">
                  提示：點畫面裡的夥伴可以直接切換；點敵人＝攻擊。鍵盤：1／2／3 選人、A 攻擊、S 特技、C 合體技、I 道具、D 防禦、Esc 返回
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3">
        {/* Battle Log Box */}
        <div className="lg:col-span-6 snes-window p-2.5 sm:p-4 flex flex-col justify-between sm:min-h-[220px]">
          <div className="text-xs font-mono text-slate-300 border-b border-blue-900/80 pb-2 mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Wand2 className="w-3.5 h-3.5 text-cyan-400" /> 戰況即時紀要 (Combat Chronicle)
            </span>
            <span className="text-[10px] text-slate-400 font-mono">NEXUS-ATB</span>
          </div>

          <div
            ref={logContainerRef}
            className="flex-1 overflow-y-auto space-y-1.5 text-xs font-mono p-2 bg-slate-950/70 rounded border border-slate-900 max-h-44"
          >
            {battleLogs.map((log) => (
              <div
                key={log.id}
                className={`leading-relaxed ${
                  log.type === 'combo'
                    ? 'text-yellow-300 font-bold bg-amber-950/30 p-1 rounded'
                    : log.type === 'critical'
                    ? 'text-amber-400 font-bold'
                    : log.type === 'damage'
                    ? 'text-rose-300'
                    : log.type === 'heal'
                    ? 'text-emerald-300'
                    : log.type === 'system'
                    ? 'text-cyan-300'
                    : 'text-slate-300'
                }`}
              >
                {log.text}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
