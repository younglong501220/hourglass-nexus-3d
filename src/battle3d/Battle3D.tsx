import React, { Suspense, forwardRef, memo, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF, useProgress } from '@react-three/drei';
import type { EraId } from '../types/game';
import { ActorHandle, wait } from './actor';
import { Humanoid } from './Humanoid';
import { Dino, MechCore, OmegaCore, Spider, VoidOrb } from './Monsters';
import { Arena } from './Arena';
import { FloatNum, FloatNums, Fx, FxLayer } from './Effects';
import { ELEMENT_COLOR, ENEMY_LOOKS, HERO_LOOKS, MODEL_URL } from './assets';

type V3 = [number, number, number];

/** 戰鬥邏輯呼叫的演出指令。每個指令回傳「打中的時間（毫秒）」，戰鬥邏輯在那時才扣血 */
export interface BattleFx {
  heroAttack(heroId: string, amount: number, crit: boolean): number;
  heroTech(heroId: string, element: string, amount: number): number;
  heroHeal(heroId: string, targets: { id: string; amount: number }[]): number;
  combo(heroIds: string[], amount: number, triple: boolean): number;
  defend(heroId: string): number;
  useItem(userId: string, targetId: string, text: string): number;
  revive(targetId: string): number;
  enemyAttack(targetId: string, amount: number, isTech: boolean, element?: string): number;
}

interface Props {
  era: EraId;
  oasis?: boolean;
  party: { id: string; status: 'alive' | 'ko' }[];
  enemyId: string;
  enemyDead: boolean;
  readyIds: string[];
  selectedId: string | null;
  outcome: 'victory' | 'defeat' | null;
  className?: string;
  /** 畫面下方／右邊被指令區蓋住的比例，鏡頭只對準沒被蓋住的那一塊 */
  bottomInset?: number;
  rightInset?: number;
  /** 點畫面裡的夥伴／敵人 */
  onHeroClick?: (id: string) => void;
  onEnemyClick?: () => void;
}

// 三位夥伴斜斜排開（後右→前左），從鏡頭看過去不會互相擋住
const HERO_SLOTS: V3[] = [
  [-1.7, 0, -1.0],
  [-2.9, 0, 0.35],
  [-4.1, 0, 1.7],
];
// 窄畫面（手機直立）站近一點，人物才不會太小
const HERO_SLOTS_COMPACT: V3[] = [
  [-1.25, 0, -0.9],
  [-2.15, 0, 0.4],
  [-3.05, 0, 1.65],
];
const HERO_YAW = Math.PI / 2;
const ENEMY_YAW = -Math.PI / 2;

// 進入遊戲就先在背景下載 3D 模型，打第一場時不用等
[MODEL_URL.animsHero, MODEL_URL.animsSkel, MODEL_URL.knight, MODEL_URL.rogue, MODEL_URL.rogueHooded, MODEL_URL.mage, MODEL_URL.barbarian].forEach(
  (u) => useGLTF.preload(u, false, true),
);

function enemySpot(enemyId: string, compact: boolean): V3 {
  const look = ENEMY_LOOKS[enemyId];
  const k = compact ? 0.78 : 1;
  if (look?.type === 'dino' && look.length > 4) return [3.6 * k, 0, 0.3];
  if (look?.type === 'omega' || look?.type === 'mechCore') return [3.2 * k, 0, 0.2];
  return [2.6 * k, 0, 0.3];
}

/** 沒被指令區蓋住的畫面寬高比；太窄就用緊湊站位 */
function useVisible(bottom: number, right: number) {
  const size = useThree((st) => st.size);
  const w = size.width * (1 - right);
  const h = size.height * (1 - bottom);
  return { w, h, size, compact: w / Math.max(1, h) < 1.45 };
}

/** 鏡頭：只對準沒被指令區蓋住的那一塊，並依寬高自動調整距離，支援震動 */
function CameraRig({ shake, bottom = 0, right = 0 }: { shake: React.MutableRefObject<number>; bottom?: number; right?: number }) {
  const camera = useThree((st) => st.camera) as THREE.PerspectiveCamera;
  const { w, h, size, compact } = useVisible(bottom, right);
  const base = useRef(new THREE.Vector3());
  const look = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => {
    // 戰場寬度（一般約 10.8、緊湊約 8）剛好塞進可見寬度
    const half = compact ? 4.1 : 5.4;
    const dist = Math.min(18, Math.max(7, half / (Math.tan((19 * Math.PI) / 180) * (w / Math.max(1, h)))));
    look.set(compact ? -0.35 : -0.45, 1.0, 0.3);
    base.current.set(look.x + 0.2, 1.1 + dist * 0.3, dist + 0.3);
  }, [w, h, compact]);
  useFrame(({ clock }, dt) => {
    // 視野只算可見區（w×h），整張畫布多出來的部分自然往下／往右延伸
    const aspect = w / Math.max(1, h);
    if (Math.abs(camera.aspect - aspect) > 1e-4 || camera.fov !== 38) {
      camera.fov = 38;
      camera.aspect = aspect;
      if (bottom > 0 || right > 0) camera.setViewOffset(w, h, 0, 0, size.width, size.height);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
    }
    const t = clock.elapsedTime;
    const s = shake.current;
    shake.current = Math.max(0, s - dt * 2.2);
    camera.position.set(
      base.current.x + Math.sin(t * 0.25) * 0.25 + (Math.random() - 0.5) * s * 0.5,
      base.current.y + (Math.random() - 0.5) * s * 0.4,
      base.current.z + Math.cos(t * 0.2) * 0.15,
    );
    camera.lookAt(look);
  });
  return null;
}

/** 腳下的光圈：可以行動時淡金色，正在下指令的人亮金色 */
function ReadyRing({ at, selected }: { at: V3; selected: boolean }) {
  const ref = useRef<THREE.Mesh>(null);
  const mat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#ffd24a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    [],
  );
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    mat.opacity = selected ? 0.75 + Math.sin(t * 6) * 0.2 : 0.3 + Math.sin(t * 3) * 0.1;
    if (ref.current) ref.current.rotation.z = t * 0.8;
  });
  return (
    <mesh ref={ref} position={[at[0], 0.03, at[2]]} rotation-x={-Math.PI / 2} material={mat}>
      <ringGeometry args={[0.5, selected ? 0.68 : 0.6, 40]} />
    </mesh>
  );
}

function Wings() {
  const l = useRef<THREE.Mesh>(null);
  const r = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const a = Math.sin(clock.elapsedTime * 5) * 0.5;
    if (l.current) l.current.rotation.y = 0.4 + a;
    if (r.current) r.current.rotation.y = -0.4 - a;
  });
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2a2440', side: THREE.DoubleSide, roughness: 0.8 }), []);
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(1.3, 0.6);
    s.lineTo(1.1, -0.1);
    s.lineTo(0.8, -0.2);
    s.lineTo(0.55, -0.5);
    s.lineTo(0.3, -0.3);
    s.lineTo(0, -0.4);
    return new THREE.ShapeGeometry(s);
  }, []);
  return (
    <group position={[0, 1.3, -0.2]}>
      <mesh ref={l} geometry={shape} material={mat} />
      <mesh ref={r} geometry={shape} material={mat} scale-x={-1} />
    </group>
  );
}

function Needles() {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (g.current) g.current.rotation.y += dt * 1.2;
  });
  return (
    <group ref={g} position-y={1.8}>
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 1.3, Math.sin(i * 2) * 0.25, Math.sin(a) * 1.3]} rotation={[0, -a, Math.PI / 2]}>
            <coneGeometry args={[0.05, 0.55, 6]} />
            <meshStandardMaterial color="#e8d8ff" emissive="#a050ff" emissiveIntensity={1} />
          </mesh>
        );
      })}
    </group>
  );
}

const Enemy = forwardRef<ActorHandle, { enemyId: string; at: V3 }>(function Enemy({ enemyId, at }, ref) {
  const look = ENEMY_LOOKS[enemyId] || ENEMY_LOOKS.rift_beast;
  switch (look.type) {
    case 'skeleton':
      return (
        <Humanoid
          ref={ref}
          model={look.model}
          anims={[MODEL_URL.animsHero, MODEL_URL.animsSkel]}
          tint={[{ match: 'Skeleton', color: look.tint }]}
          height={look.height}
          position={at}
          yaw={ENEMY_YAW}
          idleAnim="Idle_Combat"
        >
          {look.wings && <Wings />}
          {look.needles && <Needles />}
        </Humanoid>
      );
    case 'dino':
      return <Dino ref={ref} model={look.model} length={look.length} lava={look.lava} position={at} yaw={ENEMY_YAW} />;
    case 'spider':
      return <Spider ref={ref} color={look.color} size={look.size} position={at} yaw={ENEMY_YAW} />;
    case 'mechCore':
      return <MechCore ref={ref} size={look.size} position={at} yaw={ENEMY_YAW} />;
    case 'omega':
      return <OmegaCore ref={ref} size={look.size} position={at} yaw={ENEMY_YAW} />;
    default:
      return <VoidOrb ref={ref} color={look.color} size={look.size} position={at} yaw={ENEMY_YAW} />;
  }
});

function HitBox({ at, r, h, onClick }: { at: V3; r: number; h: number; onClick: () => void }) {
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }), []);
  return (
    <mesh
      position={[at[0], h / 2, at[2]]}
      material={mat}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = '')}
    >
      <cylinderGeometry args={[r, r, h, 12]} />
    </mesh>
  );
}

interface SceneApi {
  heroes: React.MutableRefObject<Record<string, ActorHandle | null>>;
  enemy: React.MutableRefObject<ActorHandle | null>;
}

const Scene = forwardRef<BattleFx, Props & { shake: React.MutableRefObject<number>; onFlash: (c: string) => void }>(function Scene(props, ref) {
  const { era, party, enemyId, enemyDead, readyIds, selectedId, outcome, shake, onFlash } = props;
  const heroes = useRef<Record<string, ActorHandle | null>>({});
  const enemy = useRef<ActorHandle | null>(null);
  const [fx, setFx] = useState<Fx[]>([]);
  const [nums, setNums] = useState<FloatNum[]>([]);
  const seq = useRef(1);
  const { compact } = useVisible(props.bottomInset ?? 0, props.rightInset ?? 0);
  const slots = compact ? HERO_SLOTS_COMPACT : HERO_SLOTS;
  const enemyAt = useMemo(() => enemySpot(enemyId, compact), [enemyId, compact]);
  const enemyLook = ENEMY_LOOKS[enemyId] || ENEMY_LOOKS.rift_beast;

  const addFx = (f: Omit<Fx, 'id'> & { kind: Fx['kind'] }) => setFx((l) => [...l, { ...(f as Fx), id: seq.current++ }]);
  const removeFx = (id: number) => setFx((l) => l.filter((f) => f.id !== id));
  const addNum = (at: V3, text: string, kind: FloatNum['kind']) => {
    const id = seq.current++;
    const jitter: V3 = [at[0] + (Math.random() - 0.5) * 0.4, at[1], at[2] + (Math.random() - 0.5) * 0.3];
    setNums((l) => [...l, { id, at: jitter, text, kind }]);
    window.setTimeout(() => setNums((l) => l.filter((n) => n.id !== id)), 1300);
  };
  const later = (ms: number, fn: () => void) => window.setTimeout(fn, ms);

  const posOf = (a: ActorHandle | null | undefined, up = 0.6): V3 => {
    if (!a?.root) return [0, 1, 0];
    const p = a.root.position;
    return [p.x, p.y + a.height * up, p.z];
  };
  const headOf = (a: ActorHandle | null | undefined): V3 => {
    const p = posOf(a, 1);
    return [p[0], p[1] + 0.35, p[2]];
  };
  const front = (target: ActorHandle, from: THREE.Vector3, gap: number) => {
    const t = target.root.position.clone();
    const dir = from.clone().sub(t).setY(0).normalize();
    return t.add(dir.multiplyScalar(target.radius + gap));
  };
  const enemyHit = (amount: number, kind: FloatNum['kind'], color = '#ffffff') => {
    const e = enemy.current;
    if (!e) return;
    e.flash(color);
    if (!e.isDead()) e.play('Hit_A', { once: true, speed: 1.3 });
    addNum(headOf(e), kind === 'combo' ? `${amount}!!` : kind === 'critical' ? `${amount}!` : `${amount}`, kind);
  };

  useImperativeHandle(ref, () => ({
    heroAttack(heroId, amount, crit) {
      const h = heroes.current[heroId];
      const e = enemy.current;
      const look = HERO_LOOKS[heroId];
      if (!h || !e || !look) return 0;
      const color = crit ? '#ffd24a' : '#ffffff';
      if (look.attack === 'melee') {
        const run = 0.38;
        const hitAt = 0.3;
        (async () => {
          await h.moveTo(front(e, h.home, 0.55), run);
          h.faceTo(e.root.position);
          h.play(look.attackAnim, { once: true, speed: 1.25 });
          await wait(hitAt * 1000);
          addFx({ kind: 'slash', at: posOf(e, 0.55), color, dur: 0.35, yaw: -Math.PI / 2 } as Fx);
          enemyHit(amount, crit ? 'critical' : 'damage');
          if (crit) shake.current = 0.6;
          await wait(380);
          await h.moveTo(h.home, run + 0.05);
          h.faceHome();
          h.idle();
        })();
        return (run + hitAt) * 1000;
      }
      // 遠程與魔法：原地出手，彈道飛過去
      const cast = look.attack === 'magic' ? 0.42 : 0.3;
      const fly = 0.3;
      h.play(look.attackAnim, { once: true, speed: 1.2 });
      later(cast * 1000, () => addFx({ kind: 'shot', from: posOf(h, 0.65), to: posOf(e, 0.55), color: look.shotColor, dur: fly, size: look.attack === 'magic' ? 1.2 : 0.8 } as Fx));
      later((cast + fly) * 1000, () => {
        addFx({ kind: 'burst', at: posOf(e, 0.55), color: look.shotColor, dur: 0.45, size: 0.6 } as Fx);
        enemyHit(amount, crit ? 'critical' : 'damage');
        if (crit) shake.current = 0.6;
      });
      return (cast + fly) * 1000;
    },

    heroTech(heroId, element, amount) {
      const h = heroes.current[heroId];
      const e = enemy.current;
      const look = HERO_LOOKS[heroId];
      if (!h || !e || !look) return 0;
      const color = ELEMENT_COLOR[element] || look.shotColor;
      h.play(look.techAnim, { once: true, speed: 1.1 });
      addFx({ kind: 'ring', at: [h.root.position.x, 0.05, h.root.position.z], color, dur: 0.6, size: 1.2 } as Fx);
      const target = posOf(e, 0.5);
      let hitMs = 750;
      if (element === 'lightning') {
        later(450, () => addFx({ kind: 'bolt', at: [target[0], 0, target[2]], color, dur: 0.5 } as Fx));
        hitMs = 520;
      } else if (element === 'physical') {
        later(250, () => addFx({ kind: 'ring', at: [target[0], 0.05, target[2]], color, dur: 0.6, size: 2.6 } as Fx));
        later(150, () => addFx({ kind: 'shot', from: posOf(h, 0.5), to: target, color, dur: 0.3, size: 1.4 } as Fx));
        hitMs = 460;
      } else {
        later(380, () => addFx({ kind: 'shot', from: posOf(h, 0.7), to: target, color, dur: 0.35, size: 1.6 } as Fx));
        hitMs = 750;
      }
      later(hitMs, () => {
        addFx({ kind: 'burst', at: target, color, dur: 0.7, size: 1.2 } as Fx);
        enemyHit(amount, 'damage', color);
        shake.current = 0.5;
      });
      return hitMs;
    },

    heroHeal(heroId, targets) {
      const h = heroes.current[heroId];
      if (!h) return 0;
      h.play('Spellcast_Raise', { once: true });
      addFx({ kind: 'ring', at: [h.root.position.x, 0.05, h.root.position.z], color: ELEMENT_COLOR.heal, dur: 0.7, size: 1.3 } as Fx);
      later(500, () =>
        targets.forEach((t) => {
          const a = heroes.current[t.id];
          if (!a) return;
          addFx({ kind: 'sparkle', at: [a.root.position.x, 0, a.root.position.z], color: ELEMENT_COLOR.heal, dur: 1.1 } as Fx);
          addNum(headOf(a), `+${t.amount}`, 'heal');
        }),
      );
      return 500;
    },

    combo(heroIds, amount, triple) {
      const e = enemy.current;
      const hs = heroIds.map((id) => heroes.current[id]).filter(Boolean) as ActorHandle[];
      if (!e || !hs.length) return 0;
      const colors = heroIds.map((id) => HERO_LOOKS[id]?.shotColor || '#ffffff');
      hs.forEach((h, i) => {
        const look = HERO_LOOKS[heroIds[i]];
        h.play(look?.attack === 'melee' ? '2H_Melee_Attack_Spin' : 'Spellcast_Long', { once: true });
        addFx({ kind: 'ring', at: [h.root.position.x, 0.05, h.root.position.z], color: colors[i], dur: 0.9, size: 1.5 } as Fx);
        later(350 + i * 120, () => addFx({ kind: 'shot', from: posOf(h, 0.7), to: posOf(e, 0.6), color: colors[i], dur: 0.45, size: 1.8 } as Fx));
      });
      const hitMs = 950 + hs.length * 120;
      later(hitMs - 150, () => addFx({ kind: 'pillar', at: [e.root.position.x, 0, e.root.position.z], dur: 1.3, colors } as Fx));
      later(hitMs, () => {
        onFlash(triple ? '#fff4c0' : '#ffffff');
        colors.forEach((c, i) => later(i * 90, () => addFx({ kind: 'burst', at: posOf(e, 0.5), color: c, dur: 0.9, size: 1.8 + i * 0.3 } as Fx)));
        enemyHit(amount, 'combo', '#ffffff');
        shake.current = triple ? 1.4 : 1.0;
      });
      later(hitMs + 600, () => hs.forEach((h) => !h.isDead() && h.play('Cheer', { once: true, speed: 1.4 })));
      return hitMs;
    },

    defend(heroId) {
      const h = heroes.current[heroId];
      if (!h) return 0;
      h.play('Block', { once: true });
      addFx({ kind: 'shield', at: [h.root.position.x, 0, h.root.position.z], color: '#7fc8ff', dur: 2.5 } as Fx);
      return 0;
    },

    useItem(userId, targetId, text) {
      const u = heroes.current[userId] || heroes.current[targetId];
      const t = heroes.current[targetId];
      u?.play('Use_Item', { once: true });
      later(450, () => {
        if (!t) return;
        addFx({ kind: 'sparkle', at: [t.root.position.x, 0, t.root.position.z], color: ELEMENT_COLOR.heal, dur: 1 } as Fx);
        addNum(headOf(t), text, 'heal');
      });
      return 450;
    },

    revive(targetId) {
      const t = heroes.current[targetId];
      if (!t) return 0;
      addFx({ kind: 'pillar', at: [t.root.position.x, 0, t.root.position.z], dur: 1, colors: ['#fff2a0'] } as Fx);
      later(300, () => addNum(headOf(t), '復活！', 'heal'));
      return 300;
    },

    enemyAttack(targetId, amount, isTech, element) {
      const e = enemy.current;
      const h = heroes.current[targetId];
      if (!e || !h) return 0;
      const color = (element && ELEMENT_COLOR[element]) || (isTech ? '#ff6a6a' : '#ffffff');
      const heroHit = () => {
        h.flash('#ff4040');
        if (!h.isDead()) h.play('Hit_A', { once: true, speed: 1.2 });
        addNum(headOf(h), `${amount}`, 'damage');
        shake.current = Math.max(shake.current, isTech ? 0.8 : 0.45);
      };
      const look = enemyLook;
      const ranged =
        (look.type === 'skeleton' && look.caster) || look.type === 'mechCore' || look.type === 'omega' || (look.type === 'dino' && element === 'fire');

      if (!ranged) {
        // 近戰：衝到目標面前攻擊再退回
        const run = look.type === 'dino' ? 0.45 : 0.4;
        const hitAt = look.type === 'skeleton' ? 0.42 : 0.28;
        (async () => {
          await e.moveTo(front(h, e.home, 0.35 + e.radius * 0.75), run, 'Running_A');
          e.faceTo(h.root.position);
          e.play(look.type === 'skeleton' ? (enemyId === 'gato_mark2' ? 'Unarmed_Melee_Attack_Punch_A' : '1H_Melee_Attack_Jump_Chop') : 'attack', { once: true, speed: 1.2 });
          await wait(hitAt * 1000);
          addFx({ kind: 'slash', at: posOf(h, 0.55), color, dur: 0.3, yaw: Math.PI / 2 } as Fx);
          if (isTech) addFx({ kind: 'burst', at: posOf(h, 0.5), color, dur: 0.5, size: 0.8 } as Fx);
          heroHit();
          await wait(350);
          await e.moveTo(e.home, run + 0.1, 'Running_A');
          e.faceHome();
          e.idle();
        })();
        return (run + hitAt) * 1000;
      }

      // 遠程：施法、光束、噴火
      e.play(isTech ? 'Spellcast_Long' : 'Spellcast_Shoot', { once: true });
      if (look.type === 'dino') {
        later(200, () => addFx({ kind: 'breath', from: headOf(e), to: posOf(h, 0.5), color: '#ff7a2a', dur: 0.9 } as Fx));
        later(650, () => {
          addFx({ kind: 'burst', at: posOf(h, 0.5), color: '#ff5a1a', dur: 0.6, size: 1.2 } as Fx);
          heroHit();
        });
        return 650;
      }
      const shots = isTech ? 3 : 1;
      for (let i = 0; i < shots; i++)
        later(300 + i * 110, () => addFx({ kind: 'shot', from: headOf(e), to: posOf(h, 0.55), color, dur: 0.3, size: isTech ? 1.3 : 1 } as Fx));
      const hitMs = 600 + (shots - 1) * 110;
      later(hitMs, () => {
        addFx({ kind: 'burst', at: posOf(h, 0.5), color, dur: 0.6, size: isTech ? 1.4 : 0.8 } as Fx);
        if (isTech && element === 'shadow') addFx({ kind: 'ring', at: [h.root.position.x, 0.05, h.root.position.z], color, dur: 0.8, size: 3 } as Fx);
        heroHit();
      });
      return hitMs;
    },
  }));

  // 夥伴倒下／復活
  useEffect(() => {
    party.forEach((p) => heroes.current[p.id]?.setDead(p.status === 'ko'));
  }, [party.map((p) => p.id + p.status).join(',')]);

  useEffect(() => {
    if (enemyDead) {
      const e = enemy.current;
      if (!e) return;
      e.flash('#ffffff');
      e.setDead(true);
      shake.current = 0.8;
    }
  }, [enemyDead]);

  useEffect(() => {
    if (outcome === 'victory') {
      later(700, () => party.forEach((p) => p.status === 'alive' && heroes.current[p.id]?.play('Cheer')));
    }
  }, [outcome]);

  return (
    <>
      <Arena era={era} oasis={props.oasis} />
      {party.map((p, i) => {
        const look = HERO_LOOKS[p.id];
        if (!look) return null;
        const at = slots[i] || slots[0];
        return (
          <React.Fragment key={p.id}>
            <Humanoid
              ref={(r) => {
                heroes.current[p.id] = r;
              }}
              model={look.model}
              anims={[MODEL_URL.animsHero]}
              show={look.show}
              tint={look.tint}
              metal={look.metal}
              height={look.height}
              position={at}
              yaw={HERO_YAW}
              phase={i * 0.37}
            />
            {readyIds.includes(p.id) && p.status === 'alive' && <ReadyRing at={at} selected={selectedId === p.id} />}
          </React.Fragment>
        );
      })}
      <Enemy ref={enemy} enemyId={enemyId} at={enemyAt} />
      {/* 看不見的點擊範圍：點夥伴切換指令、點敵人直接攻擊 */}
      {party.map((p, i) => (
        <HitBox key={'hit-' + p.id} at={slots[i] || slots[0]} r={0.6} h={1.9} onClick={() => props.onHeroClick?.(p.id)} />
      ))}
      <HitBox at={enemyAt} r={enemyLook.type === 'dino' ? 1.8 : enemyLook.type === 'skeleton' ? 0.7 * Math.max(1, enemyLook.height / 1.7) : 1.2} h={enemyLook.type === 'skeleton' ? enemyLook.height + 0.3 : 3} onClick={() => props.onEnemyClick?.()} />
      <FxLayer list={fx} onDone={removeFx} />
      <FloatNums list={nums} />
      <CameraRig shake={shake} bottom={props.bottomInset ?? 0} right={props.rightInset ?? 0} />
    </>
  );
});

/** 3D 戰場（含載入中的畫面與合體技閃光） */
const Battle3DInner = forwardRef<BattleFx, Props>(function Battle3D(props, ref) {
  const shake = useRef(0);
  const [flash, setFlash] = useState<string | null>(null);
  const { active, progress } = useProgress();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!active && progress >= 100) setReady(true);
  }, [active, progress]);
  useEffect(() => {
    const t = window.setTimeout(() => setReady(true), 15000); // 最多等 15 秒，不要卡住畫面
    return () => window.clearTimeout(t);
  }, []);
  const onFlash = (c: string) => {
    setFlash(c);
    window.setTimeout(() => setFlash(null), 180);
  };
  return (
    <div className={props.className || 'relative'}>
      <Canvas dpr={[1, 1.5]} camera={{ fov: 38, position: [0.5, 3.5, 9], near: 0.1, far: 120 }} gl={{ antialias: true, powerPreference: 'high-performance' }}>
        <Suspense fallback={null}>
          <Scene ref={ref} {...props} shake={shake} onFlash={onFlash} />
        </Suspense>
      </Canvas>
      {!ready && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/85 text-amber-200 text-sm font-mono">
          <div className="w-10 h-10 border-4 border-amber-400/30 border-t-amber-300 rounded-full animate-spin" />
          載入 3D 戰場… {Math.round(progress)}%
        </div>
      )}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-150"
        style={{ background: flash || 'transparent', opacity: flash ? 0.55 : 0 }}
      />
    </div>
  );
});

/** 戰鬥畫面每格都在更新 ATB，3D 場景只在真正有變化時才重新整理 */
export const Battle3D = memo(Battle3DInner);
export default Battle3D;
