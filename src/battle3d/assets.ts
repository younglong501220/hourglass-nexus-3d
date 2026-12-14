// 3D 戰鬥用的模型設定。
// 人物與骷髏：KayKit Adventurers / Skeletons（Kay Lousberg，CC0 授權，可免費商用）。
// 恐龍與樹：沿用作者自己的「3D 侏羅紀恐龍大亨」由程式產生的模型。
// 所有 KayKit 角色共用同一副骨架，所以動作只存一份（anims_hero.glb / anims_skel.glb）。

const M = './models/';

export const MODEL_URL = {
  animsHero: M + 'anims_hero.glb',
  animsSkel: M + 'anims_skel.glb',
  knight: M + 'knight.glb',
  rogue: M + 'rogue_willow.glb', // 綠色換成橘色（薇洛）
  rogueHooded: M + 'rogue_celine.glb', // 綠色換成天藍色（瑟琳）
  barbarian: M + 'barbarian_rena.glb', // 藍色換成赤石紅（烈娜）
  mage: M + 'mage.glb',
  skeletonMinion: M + 'skeleton_minion.glb',
  skeletonRogue: M + 'skeleton_rogue.glb',
  skeletonMage: M + 'skeleton_mage.glb',
  skeletonWarrior: M + 'skeleton_warrior.glb',
  trex: M + 'trex.gltf',
  raptor: M + 'velociraptor.gltf',
  palm: M + 'tree_palm.gltf',
  cycad: M + 'tree_cycad.gltf',
} as const;

export type AttackStyle = 'melee' | 'ranged' | 'magic';

export interface HeroLook {
  model: string;
  /** 要顯示的部位（其餘武器、盾牌、帽子會藏起來） */
  show: string[];
  /** 部位名稱包含這些字就上色（乘上顏色） */
  tint?: { match: string; color: string }[];
  /** 整體金屬感（齒輪用） */
  metal?: boolean;
  attack: AttackStyle;
  attackAnim: string;
  techAnim: string;
  /** 遠程／魔法攻擊的彈道顏色 */
  shotColor: string;
  height: number;
}

const BODY = (p: string) => [`${p}_Body`, `${p}_Head`, `${p}_ArmLeft`, `${p}_ArmRight`, `${p}_LegLeft`, `${p}_LegRight`];

export const HERO_LOOKS: Record<string, HeroLook> = {
  // 凱恩：時空劍士
  cross: {
    model: MODEL_URL.knight,
    show: [...BODY('Knight'), 'Knight_Cape', '1H_Sword'],
    attack: 'melee',
    attackAnim: '1H_Melee_Attack_Slice_Diagonal',
    techAnim: '1H_Melee_Attack_Chop',
    shotColor: '#9fd8ff',
    height: 1.55,
  },
  // 薇洛：蒸汽發明家（射釘槍 → 單手弩）
  lucca: {
    model: MODEL_URL.rogue,
    show: [...BODY('Rogue'), 'Rogue_Cape', '1H_Crossbow'],
    attack: 'ranged',
    attackAnim: '1H_Ranged_Shoot',
    techAnim: 'Spellcast_Shoot',
    shotColor: '#ffb14a',
    height: 1.5,
  },
  // 瑟琳：神殿弓手
  marle: {
    model: MODEL_URL.rogueHooded,
    show: ['Rogue_Body', 'Rogue_Head_Hooded', 'Rogue_ArmLeft', 'Rogue_ArmRight', 'Rogue_LegLeft', 'Rogue_LegRight', 'Rogue_Cape', '2H_Crossbow'],
    attack: 'ranged',
    attackAnim: '2H_Ranged_Shoot',
    techAnim: 'Spellcast_Raise',
    shotColor: '#7fd3ff',
    height: 1.5,
  },
  // 齒輪：機械守衛（全身盔甲上成古銅色）
  robo: {
    model: MODEL_URL.knight,
    show: [...BODY('Knight'), 'Knight_Helmet'],
    tint: [{ match: 'Knight', color: '#d6a05c' }],
    metal: true,
    attack: 'melee',
    attackAnim: 'Unarmed_Melee_Attack_Punch_A',
    techAnim: 'Spellcast_Shoot',
    shotColor: '#ffd36b',
    height: 1.7,
  },
  // 烈娜：赤石部族戰士
  ayla: {
    model: MODEL_URL.barbarian,
    show: [...BODY('Barbarian'), 'Barbarian_Cape'],
    attack: 'melee',
    attackAnim: 'Unarmed_Melee_Attack_Kick',
    techAnim: 'Unarmed_Melee_Attack_Punch_A',
    shotColor: '#ff7a4a',
    height: 1.55,
  },
  // 夜梟：流放星術士
  magus: {
    model: MODEL_URL.mage,
    show: [...BODY('Mage'), 'Mage_Cape', 'Mage_Hat', '2H_Staff'],
    attack: 'magic',
    attackAnim: 'Spellcast_Shoot',
    techAnim: 'Spellcast_Long',
    shotColor: '#b48cff',
    height: 1.6,
  },
};

export type EnemyKind =
  | { type: 'skeleton'; model: string; tint: string; height: number; caster?: boolean; wings?: boolean; needles?: boolean }
  | { type: 'dino'; model: string; length: number; lava?: boolean; tint?: string }
  | { type: 'voidOrb'; color: string; size: number }
  | { type: 'spider'; color: string; size: number }
  | { type: 'mechCore'; size: number }
  | { type: 'omega'; size: number };

export const ENEMY_LOOKS: Record<string, EnemyKind> = {
  rift_beast: { type: 'voidOrb', color: '#9b5cff', size: 1 },
  gato_mark2: { type: 'skeleton', model: MODEL_URL.skeletonMinion, tint: '#e0b066', height: 1.6 },
  primal_dino: { type: 'dino', model: MODEL_URL.raptor, length: 2.6 },
  tyrano_boss: { type: 'dino', model: MODEL_URL.trex, length: 4.6, lava: true },
  shadow_gargoyle: { type: 'skeleton', model: MODEL_URL.skeletonRogue, tint: '#6b6f9c', height: 1.7, wings: true },
  yakra_boss: { type: 'skeleton', model: MODEL_URL.skeletonMage, tint: '#b27ae8', height: 2.8, caster: true, needles: true },
  mutant_spider: { type: 'spider', color: '#7dff6a', size: 1.2 },
  guardian_core_boss: { type: 'mechCore', size: 1.5 },
  omega_core: { type: 'omega', size: 1.7 },
};

export const ELEMENT_COLOR: Record<string, string> = {
  fire: '#ff7a2a',
  lightning: '#9fd8ff',
  water: '#5fc8ff',
  shadow: '#a46bff',
  physical: '#ffe08a',
  heal: '#6dffb0',
};
