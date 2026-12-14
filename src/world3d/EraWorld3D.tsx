import React, { Suspense, forwardRef, memo, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { Html, useProgress } from '@react-three/drei';
import type { EraId, EraInfo } from '../types/game';

type Landmark = EraInfo['landmarks'][number];
import { ActorHandle, wait } from '../battle3d/actor';
import { Humanoid } from '../battle3d/Humanoid';
import { Arena } from '../battle3d/Arena';
import { Fx, FxLayer } from '../battle3d/Effects';
import { HERO_LOOKS, MODEL_URL } from '../battle3d/assets';
import { LANDMARK_FLAG, LANDMARK_RADIUS, LandmarkModel, WORLD_LAYOUT } from './Landmarks';

type V3 = [number, number, number];

export interface WorldApi {
  /** 走到地標前面（到了會呼叫 onArrive） */
  goToLandmark(id: string): void;
  /** 在地標前做出動作（調查、播種、拔劍…），回傳動作時間（毫秒） */
  act(id: string, kind: 'butterfly' | 'boss' | 'heal' | 'talk'): number;
  /** 時流扭曲：開始穿越，mid 時呼叫 onMid（切換時代），總長 WARP_MS */
  warp(onMid: () => void): void;
}

export const WARP_MS = 2600;

interface Props {
  era: EraId;
  flags: Record<string, boolean>;
  partyIds: string[];
  landmarks: Landmark[];
  selectedId: string | null;
  bottomInset?: number;
  rightInset?: number;
  onArrive?: (id: string) => void;
  onWalkStart?: (id: string | null) => void;
  className?: string;
}

const RUN_SPEED = 3.4;
const WALK_SPEED = 1.7;
const FOLLOW: [number, number][] = [
  [0.65, 0.95],
  [-0.65, 0.95],
];

const TYPE_STYLE: Record<string, { badge: string; cls: string }> = {
  butterfly: { badge: '🦋', cls: 'border-amber-400/80 text-amber-100 bg-amber-950/75' },
  boss: { badge: '⚔️', cls: 'border-red-500/80 text-red-100 bg-red-950/75' },
  talk: { badge: '💬', cls: 'border-sky-400/70 text-sky-100 bg-slate-950/75' },
  explore: { badge: '🔍', cls: 'border-sky-400/70 text-sky-100 bg-slate-950/75' },
};

/** 鏡頭：俯瞰整個時代，跟著隊伍緩緩移動；穿越時旋轉、拉寬視角 */
function WorldCamera({
  leader,
  bottom,
  right,
  warpT,
}: {
  leader: React.MutableRefObject<ActorHandle | null>;
  bottom: number;
  right: number;
  warpT: React.MutableRefObject<number>;
}) {
  const camera = useThree((st) => st.camera) as THREE.PerspectiveCamera;
  const size = useThree((st) => st.size);
  const look = useMemo(() => new THREE.Vector3(0, 0.6, 0), []);
  const want = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    const w = size.width * (1 - right);
    const h = size.height * (1 - bottom);
    const aspect = w / Math.max(1, h);
    const narrow = aspect < 1.25;
    // 可見範圍：一般能看到整個區域（約 19 單位寬），窄畫面約 12 單位並更緊跟隊伍
    const half = narrow ? 6.2 : 9.6;
    const t = warpT.current; // 0＝沒有穿越
    const swirl = t > 0 ? Math.sin(Math.min(1, t) * Math.PI) : 0;
    const fov = 40 + swirl * 32;
    const d = Math.min(26, Math.max(9, half / (Math.tan(((fov / 2) * Math.PI) / 180) * aspect))) * (1 - swirl * 0.35);
    if (Math.abs(camera.aspect - aspect) > 1e-4 || Math.abs(camera.fov - fov) > 1e-3) {
      camera.fov = fov;
      camera.aspect = aspect;
      if (bottom > 0 || right > 0) camera.setViewOffset(w, h, 0, 0, size.width, size.height);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
    }
    const p = leader.current?.root?.position;
    const fx = narrow ? 0.85 : 0.3;
    want.set(p ? THREE.MathUtils.clamp(p.x * fx, -6, 6) : 0, 0.6, p ? THREE.MathUtils.clamp(p.z * 0.35 - 0.6, -3, 2) : -0.6);
    look.lerp(want, Math.min(1, dt * 2.5));
    const ang = t > 0 ? Math.pow(Math.min(1, t), 1.6) * Math.PI * 2 : 0;
    camera.position.set(look.x + Math.sin(ang) * d * 0.72, look.y + d * 0.78, look.z + Math.cos(ang) * d * 0.72);
    camera.up.set(Math.sin(swirl * 0.6) * 0.4, 1, 0).normalize();
    camera.lookAt(look);
  });
  return null;
}

/** 時流扭曲的漩渦：螺旋沙粒＋旋轉光環，圍著隊伍 */
export function Vortex({ at, warpT }: { at: React.MutableRefObject<ActorHandle | null>; warpT: React.MutableRefObject<number> }) {
  const g = useRef<THREE.Group>(null);
  const n = 260;
  const { geo, seeds } = useMemo(() => {
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    return { geo: gg, seeds: Array.from({ length: n }, () => [Math.random() * Math.PI * 2, Math.random(), 0.6 + Math.random() * 2.6]) };
  }, []);
  const pts = useMemo(
    () => new THREE.PointsMaterial({ color: '#ffe2a0', size: 0.09, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    [],
  );
  const rings = useMemo(
    () => ['#ffd27a', '#9ad8ff', '#c49aff'].map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })),
    [],
  );
  useFrame(({ clock }) => {
    const t = warpT.current;
    const vis = t > 0 && t < 1;
    if (!g.current) return;
    g.current.visible = vis;
    if (!vis) return;
    const p = at.current?.root?.position;
    if (p) g.current.position.set(p.x, 0, p.z);
    const k = Math.sin(t * Math.PI);
    const time = clock.elapsedTime;
    const arr = geo.attributes.position.array as Float32Array;
    seeds.forEach(([a, h, r], i) => {
      const y = ((h + time * 0.6) % 1) * 5;
      const rr = r * (1.2 - y / 6) * (0.4 + k * 0.8);
      const aa = a + time * (2 + 3 * k) + y * 0.8;
      arr[i * 3] = Math.cos(aa) * rr;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = Math.sin(aa) * rr;
    });
    geo.attributes.position.needsUpdate = true;
    pts.opacity = k;
    rings.forEach((m, i) => (m.opacity = k * (0.7 - i * 0.15)));
    g.current.children.forEach((c, i) => {
      if (i === 0) return;
      c.rotation.z = time * (1.5 + i) * (i % 2 ? 1 : -1);
      c.scale.setScalar(0.6 + k * (1 + i * 0.4));
    });
  });
  return (
    <group ref={g} visible={false}>
      <points geometry={geo} material={pts} />
      {rings.map((m, i) => (
        <mesh key={i} material={m} position-y={0.6 + i * 1.1} rotation-x={-Math.PI / 2 + 0.25 * (i - 1)}>
          <ringGeometry args={[1.4 + i * 0.3, 1.5 + i * 0.3, 48, 1, 0, Math.PI * 1.5]} />
        </mesh>
      ))}
      <pointLight color="#ffe2a0" intensity={6} distance={10} position-y={2} />
    </group>
  );
}

function TargetRing({ at }: { at: V3 | null }) {
  const ref = useRef<THREE.Mesh>(null);
  const m = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffd24a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), []);
  const t0 = useRef(0);
  useEffect(() => {
    t0.current = performance.now();
  }, [at]);
  useFrame(() => {
    if (!ref.current || !at) return;
    const k = Math.min(1, (performance.now() - t0.current) / 900);
    ref.current.scale.setScalar(0.4 + k * 0.6);
    m.opacity = 0.9 * (1 - k);
  });
  if (!at) return null;
  return (
    <mesh ref={ref} position={[at[0], 0.04, at[2]]} rotation-x={-Math.PI / 2} material={m}>
      <ringGeometry args={[0.35, 0.45, 32]} />
    </mesh>
  );
}

const Scene = forwardRef<WorldApi, Props & { warpT: React.MutableRefObject<number> }>(function Scene(props, ref) {
  const { era, flags, partyIds, landmarks, selectedId, warpT, onArrive, onWalkStart } = props;
  const layout = WORLD_LAYOUT[era] || WORLD_LAYOUT.AD_1000;
  const heroes = useRef<(ActorHandle | null)[]>([]);
  const leader = useMemo(() => ({ current: null as ActorHandle | null }), []);
  const [fx, setFx] = useState<Fx[]>([]);
  const [target, setTarget] = useState<V3 | null>(null);
  const seq = useRef(1);
  const walkId = useRef(0);
  const oasis = !!flags['seed_planted'];

  // 每個時代的出生點：隊長在前，兩位夥伴跟在後面（穩定的陣列，避免重畫時被拉回原位）
  const spawns = useMemo<V3[]>(() => {
    const [sx, sz] = layout.spawn;
    return [[sx, 0, sz], [sx + FOLLOW[0][0], 0, sz + FOLLOW[0][1]], [sx + FOLLOW[1][0], 0, sz + FOLLOW[1][1]]];
  }, [era]);

  const addFx = (f: { kind: Fx['kind'] } & Record<string, unknown>) => setFx((l) => [...l, { ...(f as unknown as Fx), id: seq.current++ }]);

  const walk = async (dest: THREE.Vector3, landmarkId: string | null, face?: THREE.Vector3) => {
    const lead = heroes.current[0];
    if (!lead?.root) return;
    const my = ++walkId.current;
    onWalkStart?.(landmarkId);
    const from = lead.root.position.clone();
    const dist = from.distanceTo(dest);
    const run = dist > 2.2;
    const sec = dist / (run ? RUN_SPEED : WALK_SPEED);
    const anim = run ? 'Running_A' : 'Walking_A';
    const dir = dest.clone().sub(from).setY(0);
    if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1);
    dir.normalize();
    const right = new THREE.Vector3(dir.z, 0, -dir.x);
    heroes.current.slice(1).forEach((h, i) => {
      if (!h?.root) return;
      const p = dest.clone().addScaledVector(dir, -FOLLOW[i][1]).addScaledVector(right, FOLLOW[i][0]);
      const s = h.root.position.distanceTo(p) / (run ? RUN_SPEED : WALK_SPEED);
      window.setTimeout(() => {
        if (walkId.current !== my) return;
        h.moveTo(p, Math.max(0.2, s), anim).then(() => {
          if (walkId.current !== my) return;
          if (face) h.faceTo(face);
          h.idle();
        });
      }, 140 + i * 120);
    });
    await lead.moveTo(dest, Math.max(0.15, sec), anim);
    if (walkId.current !== my) return;
    if (face) lead.faceTo(face);
    lead.idle();
    if (landmarkId) onArrive?.(landmarkId);
  };

  const lmPos = (id: string) => {
    const p = layout.landmarks[id];
    return p ? new THREE.Vector3(p[0], 0, p[1]) : null;
  };

  const goToLandmark = (id: string) => {
    const lp = lmPos(id);
    const lead = heroes.current[0];
    if (!lp || !lead?.root) return;
    const r = (LANDMARK_RADIUS[id] || 1.6) + 0.7;
    const away = lead.root.position.clone().sub(lp).setY(0);
    if (away.lengthSq() < 0.01) away.set(0, 0, 1);
    // 從地標朝玩家的方向停下，盡量停在地標前方（靠鏡頭那側）
    away.normalize().lerp(new THREE.Vector3(0, 0, 1), 0.35).normalize();
    const dest = lp.clone().addScaledVector(away, r);
    setTarget(null);
    walk(dest, id, lp);
  };

  useImperativeHandle(ref, () => ({
    goToLandmark,
    act(id, kind) {
      const lp = lmPos(id);
      const lead = heroes.current[0];
      if (!lead) return 0;
      if (kind === 'boss') {
        lead.play('1H_Melee_Attack_Chop', { once: true });
        heroes.current.slice(1).forEach((h) => h?.play('Blocking', { once: true }));
        if (lp) addFx({ kind: 'burst', at: [lp.x, 1.2, lp.z], color: '#ff4a3a', dur: 0.7, size: 1.4 });
        return 650;
      }
      if (kind === 'heal') {
        lead.play('Cheer', { once: true });
        heroes.current.forEach((h) => h?.root && addFx({ kind: 'sparkle', at: [h.root.position.x, 0, h.root.position.z], color: '#6dffb0', dur: 1.3 }));
        return 300;
      }
      lead.play(kind === 'butterfly' ? 'PickUp' : 'Interact', { once: true });
      if (kind === 'butterfly' && lp) {
        // 改寫歷史：金色光柱＋光環
        window.setTimeout(() => {
          addFx({ kind: 'pillar', at: [lp.x, 0, lp.z], dur: 1.6, colors: ['#ffd24a', '#9affc8'] });
          addFx({ kind: 'ring', at: [lp.x, 0.05, lp.z], color: '#ffd24a', dur: 1.0, size: 3.2 });
        }, 350);
        window.setTimeout(() => heroes.current.forEach((h) => h?.play('Cheer', { once: true })), 900);
        return 1100;
      }
      return 650;
    },
    warp(onMid) {
      const t0 = performance.now();
      heroes.current.forEach((h) => h?.play('Spellcast_Raise', { once: true }));
      let mid = false;
      const tick = () => {
        const t = (performance.now() - t0) / WARP_MS;
        warpT.current = Math.min(1, t);
        if (!mid && t >= 0.45) {
          mid = true;
          onMid();
        }
        if (t < 1) requestAnimationFrame(tick);
        else warpT.current = 0;
      };
      requestAnimationFrame(tick);
    },
  }));

  const onGround = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (warpT.current > 0) return;
    const p = e.point.clone().setY(0);
    const lim = era === 'END_OF_TIME' ? 8.6 : 10;
    if (p.length() > lim) p.setLength(lim);
    setTarget([p.x, 0, p.z]);
    walk(p, null);
  };

  const groundMat = useMemo(() => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }), []);
  const hitMat = groundMat;

  return (
    <>
      <Arena era={era} oasis={oasis} />
      <mesh rotation-x={-Math.PI / 2} position-y={0.01} material={groundMat} onClick={onGround}>
        <circleGeometry args={[14, 32]} />
      </mesh>

      {landmarks.map((lm) => {
        const p = layout.landmarks[lm.id];
        if (!p) return null;
        const flag = LANDMARK_FLAG[lm.id];
        const done = flag ? !!flags[flag] : false;
        const st = TYPE_STYLE[lm.actionType] || TYPE_STYLE.talk;
        const r = LANDMARK_RADIUS[lm.id] || 1.6;
        const sel = selectedId === lm.id;
        return (
          <group key={era + lm.id} position={[p[0], 0, p[1]]}>
            <LandmarkModel id={lm.id} done={done} oasis={oasis} />
            <mesh
              position-y={1.5}
              material={hitMat}
              onClick={(e) => {
                e.stopPropagation();
                if (warpT.current > 0) return;
                goToLandmark(lm.id);
              }}
              onPointerOver={() => (document.body.style.cursor = 'pointer')}
              onPointerOut={() => (document.body.style.cursor = '')}
            >
              <cylinderGeometry args={[r, r, 3, 12]} />
            </mesh>
            {sel && (
              <mesh rotation-x={-Math.PI / 2} position-y={0.03}>
                <ringGeometry args={[r + 0.15, r + 0.3, 48]} />
                <meshBasicMaterial color="#ffd24a" transparent opacity={0.8} depthWrite={false} />
              </mesh>
            )}
            <Html position={[0, lm.id === 'cathedral_shadows' ? 5.6 : lm.id === 'eden_oasis' && oasis ? 5.2 : 3.6, 0]} center zIndexRange={[6, 0]}>
              <button
                onClick={() => warpT.current === 0 && goToLandmark(lm.id)}
                className={`whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] sm:text-xs font-bold shadow-lg ${st.cls} ${sel ? 'ring-2 ring-amber-300' : ''}`}
              >
                {st.badge} {lm.name.split('（')[0].split('：')[0]}
                {done && <span className="ml-1 text-emerald-300">✓</span>}
              </button>
            </Html>
          </group>
        );
      })}

      {partyIds.slice(0, 3).map((id, i) => {
        const look = HERO_LOOKS[id];
        if (!look) return null;
        return (
          <Humanoid
            key={era + id}
            ref={(r) => {
              heroes.current[i] = r;
              if (i === 0) leader.current = r;
            }}
            model={look.model}
            anims={[MODEL_URL.animsHero]}
            show={look.show}
            tint={look.tint}
            metal={look.metal}
            height={look.height}
            position={spawns[i]}
            yaw={Math.PI}
            phase={i * 0.4}
          />
        );
      })}

      <TargetRing at={target} />
      <Vortex at={leader} warpT={warpT} />
      <FxLayer list={fx} onDone={(id) => setFx((l) => l.filter((f) => f.id !== id))} />
      <WorldCamera leader={leader} bottom={props.bottomInset ?? 0} right={props.rightInset ?? 0} warpT={warpT} />
    </>
  );
});

const EraWorldInner = forwardRef<WorldApi, Props>(function EraWorld3D(props, ref) {
  const warpT = useRef(0);
  const { active, progress } = useProgress();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!active && progress >= 100) setReady(true);
  }, [active, progress]);
  useEffect(() => {
    const t = window.setTimeout(() => setReady(true), 15000);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <div className={props.className || 'relative'}>
      <Canvas dpr={[1, 1.5]} camera={{ fov: 40, position: [0, 10, 12], near: 0.1, far: 140 }} gl={{ antialias: true, powerPreference: 'high-performance' }}>
        <Suspense fallback={null}>
          <Scene ref={ref} {...props} warpT={warpT} />
        </Suspense>
      </Canvas>
      {!ready && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/85 text-amber-200 text-sm font-mono">
          <div className="w-10 h-10 border-4 border-amber-400/30 border-t-amber-300 rounded-full animate-spin" />
          載入 3D 時代地圖… {Math.round(progress)}%
        </div>
      )}
    </div>
  );
});

export const EraWorld3D = memo(EraWorldInner);
export default EraWorld3D;

export { wait };
