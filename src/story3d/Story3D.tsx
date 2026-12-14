import React, { Suspense, memo, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useProgress } from '@react-three/drei';
import type { EraId } from '../types/game';
import type { ActorHandle } from '../battle3d/actor';
import { Humanoid } from '../battle3d/Humanoid';
import { Arena } from '../battle3d/Arena';
import { Fx, FxLayer } from '../battle3d/Effects';
import { HERO_LOOKS, MODEL_URL } from '../battle3d/assets';
import { Gatekeeper, LandmarkModel } from '../world3d/Landmarks';
import { Vortex } from '../world3d/EraWorld3D';
import { VISIONS, VisionKind } from './storyCast';

type V3 = [number, number, number];

export interface Story3DProps {
  era: EraId;
  oasis: boolean;
  partyIds: string[];
  /** 說話的人：夥伴 id、'gatekeeper'、'fairy'、'survivor'，或 null＝旁白 */
  speaker: string | null;
  hologram: boolean;
  /** 每換一句台詞就加一，用來觸發說話動作 */
  lineId: number;
  gesture: string | null;
  listenerGesture: string | null;
  vision: { kind: VisionKind; t0: number } | null;
  warpT0: number | null;
  warpMs: number;
  bottomInset: number;
  rightInset?: number;
  className?: string;
}

const NPC_SLOT: V3 = [1.7, 0, 0.3];
const PARTY_WITH_NPC: V3[] = [
  [-1.9, 0, -0.7],
  [-2.6, 0, 0.55],
  [-1.5, 0, 1.5],
];
const PARTY_ALONE: V3[] = [
  [-1.5, 0, 0.3],
  [0, 0, -0.35],
  [1.5, 0, 0.3],
];
const HERO_IDS = ['cross', 'lucca', 'marle', 'robo', 'ayla', 'magus'];

const yawTo = (from: V3, to: V3) => Math.atan2(to[0] - from[0], to[2] - from[2]);

/** 森林妖精：會飄的發光小精靈 */
function Fairy({ at }: { at: V3 }) {
  const g = useRef<THREE.Group>(null);
  const wl = useRef<THREE.Group>(null);
  const wr = useRef<THREE.Group>(null);
  const wing = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#bfeaff', transparent: true, opacity: 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
    [],
  );
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (g.current) g.current.position.y = 1.4 + Math.sin(t * 2) * 0.15;
    const a = Math.sin(t * 22) * 0.6;
    if (wl.current) wl.current.rotation.y = 0.5 + a;
    if (wr.current) wr.current.rotation.y = -0.5 - a;
  });
  return (
    <group position={at}>
      <group ref={g}>
        <mesh>
          <sphereGeometry args={[0.16, 16, 12]} />
          <meshStandardMaterial color="#fff6d8" emissive="#ffe08a" emissiveIntensity={2.2} />
        </mesh>
        {/* 橢圓形的翅膀（以翅根為軸拍動） */}
        <group ref={wl} position={[-0.04, 0.05, -0.05]}>
          <mesh material={wing} position-x={-0.2} scale={[1, 0.6, 1]}>
            <circleGeometry args={[0.22, 20]} />
          </mesh>
        </group>
        <group ref={wr} position={[0.04, 0.05, -0.05]}>
          <mesh material={wing} position-x={0.2} scale={[1, 0.6, 1]}>
            <circleGeometry args={[0.22, 20]} />
          </mesh>
        </group>
        <pointLight color="#ffe08a" intensity={3} distance={5} />
      </group>
    </group>
  );
}

/** 鏡頭：說話的人特寫，旁白時大遠景慢慢環繞；穿越時旋轉；未來幻視時俯瞰 */
function StoryCamera({
  target,
  bottom,
  right = 0,
  warpT0,
  warpMs,
  visionOn,
}: {
  target: React.MutableRefObject<{ pos: THREE.Vector3; look: THREE.Vector3 }>;
  bottom: number;
  right?: number;
  warpT0: number | null;
  warpMs: number;
  visionOn: boolean;
}) {
  const camera = useThree((st) => st.camera) as THREE.PerspectiveCamera;
  const size = useThree((st) => st.size);
  const pos = useMemo(() => new THREE.Vector3(0, 4, 9), []);
  const look = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  useFrame(({ clock }, dt) => {
    const w = size.width * (1 - right);
    const h = size.height * (1 - bottom);
    const aspect = w / Math.max(1, h);
    const t = warpT0 ? Math.min(1, (performance.now() - warpT0) / warpMs) : 0;
    const swirl = t > 0 && t < 1 ? Math.sin(t * Math.PI) : 0;
    const fov = (aspect < 1 ? 50 : 40) + swirl * 30;
    if (Math.abs(camera.aspect - aspect) > 1e-4 || Math.abs(camera.fov - fov) > 1e-3) {
      camera.fov = fov;
      camera.aspect = aspect;
      if (bottom > 0 || right > 0) camera.setViewOffset(w, h, 0, 0, size.width, size.height);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
    }
    const k = Math.min(1, dt * (visionOn ? 1.2 : 2.2));
    pos.lerp(target.current.pos, k);
    look.lerp(target.current.look, k);
    const ang = swirl > 0 ? Math.pow(t, 1.6) * Math.PI * 2 : 0;
    const off = pos.clone().sub(look);
    off.applyAxisAngle(new THREE.Vector3(0, 1, 0), ang + Math.sin(clock.elapsedTime * 0.15) * 0.04);
    camera.position.copy(look).add(off);
    camera.up.set(Math.sin(swirl * 0.6) * 0.4, 1, 0).normalize();
    camera.lookAt(look);
  });
  return null;
}

function Scene(p: Story3DProps) {
  const { era, oasis, partyIds, speaker, hologram, lineId, gesture, listenerGesture, vision, warpT0, warpMs } = p;
  const actors = useRef<Record<string, ActorHandle | null>>({});
  const leader = useMemo(() => ({ current: null as ActorHandle | null }), []);
  const warpT = useRef(0);
  const camTarget = useRef({ pos: new THREE.Vector3(0, 4, 9), look: new THREE.Vector3(0, 1, 0) });
  const [fx, setFx] = useState<Fx[]>([]);
  const fxSeq = useRef(1);
  const [visionAfter, setVisionAfter] = useState(false);

  // 通訊中的人不在現場：從隊伍裡拿掉，改成全息投影站在對面
  const party = partyIds.slice(0, 3).filter((id) => !(hologram && id === speaker));
  // 說話的人不在隊伍裡的夥伴，或 NPC，站在對面
  const guestHero = speaker && HERO_IDS.includes(speaker) && (!party.includes(speaker) || hologram) ? speaker : null;
  const npc = speaker && !HERO_IDS.includes(speaker) ? speaker : null;
  const hasOther = !!(guestHero || npc);
  const slots = hasOther ? PARTY_WITH_NPC : PARTY_ALONE;
  const center: V3 = hasOther ? [-0.3, 0, 0.3] : [0, 0, 0.1];

  // 穿越進度（給漩渦用）
  useFrame(() => {
    warpT.current = warpT0 ? Math.min(1, (performance.now() - warpT0) / warpMs) : 0;
    if (warpT.current >= 1) warpT.current = 0;
  });

  // 鏡頭構圖
  useEffect(() => {
    if (vision) return;
    let anchor: V3 | null = null;
    let yaw = 0;
    if (speaker && party.includes(speaker)) {
      const i = party.indexOf(speaker);
      anchor = slots[i];
      yaw = hasOther ? yawTo(slots[i], NPC_SLOT) : 0;
    } else if (hasOther) {
      anchor = NPC_SLOT;
      yaw = yawTo(NPC_SLOT, slots[1]);
    }
    if (anchor) {
      // 特寫：一律從鏡頭這一側斜前方拍（夥伴從右前方、對面的人從左前方），不會卡進別人身體
      const head = npc === 'fairy' ? 1.45 : npc === 'gatekeeper' ? 1.4 : 1.25;
      const base = new THREE.Vector3(...anchor);
      const isOther = !(speaker && party.includes(speaker));
      const dir = new THREE.Vector3(isOther ? -0.45 : hasOther ? 0.55 : 0.3, 0, 1).normalize();
      camTarget.current.pos.copy(base).addScaledVector(dir, 3.0).setY(head + 0.4);
      camTarget.current.look.copy(base).setY(head - 0.05);
      void yaw;
    } else {
      camTarget.current.pos.set(center[0] + 0.6, 3.4, 8.4);
      camTarget.current.look.set(center[0], 1.0, center[2]);
    }
  }, [speaker, lineId, hasOther, party.join(','), !!vision]);

  // 說話的動作
  useEffect(() => {
    if (!gesture || vision) return;
    const t = window.setTimeout(() => {
      const a = speaker ? actors.current[speaker] : null;
      a?.play(gesture, { once: true });
      if (listenerGesture)
        Object.entries(actors.current).forEach(([id, h]) => {
          if (id !== speaker) h?.play(listenerGesture, { once: true, speed: 1.2 });
        });
    }, 250);
    return () => window.clearTimeout(t);
  }, [lineId]);

  // 未來幻視：先看到改變前，再一陣光變成改變後
  const v = vision ? VISIONS[vision.kind] : null;
  useEffect(() => {
    if (!vision || !v) return;
    setVisionAfter(false);
    camTarget.current.pos.set(v.at[0] + 1.5, 8.5, v.at[1] + 12);
    camTarget.current.look.set(v.at[0], 2.0, v.at[1]);
    const t1 = window.setTimeout(() => {
      setVisionAfter(true);
      setFx((l) => [
        ...l,
        { id: fxSeq.current++, kind: 'pillar', at: [v.at[0], 0, v.at[1]], dur: 1.8, colors: v.colors },
        { id: fxSeq.current++, kind: 'ring', at: [v.at[0], 0.05, v.at[1]], color: v.colors[0], dur: 1.4, size: 5 },
      ]);
      camTarget.current.pos.set(v.at[0] - 1.5, 6.5, v.at[1] + 11);
    }, 1500);
    return () => window.clearTimeout(t1);
  }, [vision?.t0]);

  if (vision && v) {
    return (
      <>
        <Arena era={v.era} oasis={v.oasisAfter ? visionAfter : oasis} />
        {v.landmark && (
          <group position={[v.at[0], 0, v.at[1]]}>
            <LandmarkModel id={v.landmark} done={visionAfter} oasis={v.oasisAfter ? visionAfter : oasis} />
          </group>
        )}
        <FxLayer list={fx} onDone={(id) => setFx((l) => l.filter((f) => f.id !== id))} />
        <StoryCamera target={camTarget} bottom={p.bottomInset} warpT0={null} warpMs={warpMs} visionOn />
      </>
    );
  }

  return (
    <>
      <Arena era={era} oasis={oasis} />
      {party.map((id, i) => {
        const look = HERO_LOOKS[id];
        if (!look) return null;
        const at = slots[i];
        return (
          <Humanoid
            key={era + id + (hasOther ? 'n' : 'a')}
            ref={(r) => {
              actors.current[id] = r;
              if (i === 0) leader.current = r;
            }}
            model={look.model}
            anims={[MODEL_URL.animsHero]}
            show={look.show}
            tint={look.tint}
            metal={look.metal}
            height={look.height}
            position={at}
            yaw={hasOther ? yawTo(at, NPC_SLOT) : yawTo(at, [at[0] * 0.3, 0, 6])}
            phase={i * 0.4}
          />
        );
      })}
      {guestHero && HERO_LOOKS[guestHero] && (
        <Humanoid
          key={era + 'guest' + guestHero + (hologram ? 'h' : '')}
          ref={(r) => {
            actors.current[guestHero] = r;
          }}
          model={HERO_LOOKS[guestHero].model}
          anims={[MODEL_URL.animsHero]}
          show={HERO_LOOKS[guestHero].show}
          tint={HERO_LOOKS[guestHero].tint}
          metal={HERO_LOOKS[guestHero].metal}
          height={HERO_LOOKS[guestHero].height}
          position={NPC_SLOT}
          yaw={yawTo(NPC_SLOT, slots[1])}
          hologram={hologram}
        />
      )}
      {hologram && guestHero && (
        <mesh position={[NPC_SLOT[0], 0.03, NPC_SLOT[2]]} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[0.45, 0.6, 32]} />
          <meshBasicMaterial color="#5ad8ff" transparent opacity={0.7} depthWrite={false} />
        </mesh>
      )}
      {npc === 'survivor' && (
        <Humanoid
          key={era + 'survivor'}
          ref={(r) => {
            actors.current.survivor = r;
          }}
          model={MODEL_URL.knight}
          anims={[MODEL_URL.animsHero]}
          show={['Knight_Body', 'Knight_Head', 'Knight_ArmLeft', 'Knight_ArmRight', 'Knight_LegLeft', 'Knight_LegRight', 'Knight_Cape', 'Knight_Helmet']}
          tint={[{ match: 'Knight', color: '#9a8a70' }]}
          height={1.6}
          position={NPC_SLOT}
          yaw={yawTo(NPC_SLOT, slots[1])}
        />
      )}
      {npc === 'gatekeeper' && (
        <group position={NPC_SLOT} rotation-y={yawTo(NPC_SLOT, slots[1])}>
          <Gatekeeper at={[0, 0, 0]} />
        </group>
      )}
      {npc === 'fairy' && <Fairy at={NPC_SLOT} />}
      <Vortex at={leader} warpT={warpT} />
      <StoryCamera target={camTarget} bottom={p.bottomInset} right={p.rightInset ?? 0} warpT0={warpT0} warpMs={warpMs} visionOn={false} />
    </>
  );
}

function Story3DInner(p: Story3DProps) {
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
    <div className={p.className || 'relative'}>
      <Canvas dpr={[1, 1.5]} camera={{ fov: 40, position: [0, 4, 9], near: 0.1, far: 140 }} gl={{ antialias: true, powerPreference: 'high-performance' }}>
        <Suspense fallback={null}>
          <Scene {...p} />
        </Suspense>
      </Canvas>
      {!ready && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/85 text-amber-200 text-sm font-mono">
          <div className="w-10 h-10 border-4 border-amber-400/30 border-t-amber-300 rounded-full animate-spin" />
          載入 3D 劇情舞台… {Math.round(progress)}%
        </div>
      )}
    </div>
  );
}

export const Story3D = memo(Story3DInner);
export default Story3D;
