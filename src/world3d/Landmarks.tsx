import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

// 十五個時代地標，全部用程式繪製。done＝這個地標的因果已經改寫（或強敵已被打倒），外觀會跟著改變。

const mat = (color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
const glow = (color: string, intensity = 1.5) =>
  new THREE.MeshStandardMaterial({ color, emissive: new THREE.Color(color), emissiveIntensity: intensity, roughness: 0.4 });

function Spin({ speed = 1, axis = 'y', children }: { speed?: number; axis?: 'x' | 'y' | 'z'; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (g.current) g.current.rotation[axis] += dt * speed;
  });
  return <group ref={g}>{children}</group>;
}

function Bob({ amp = 0.15, speed = 2, children }: { amp?: number; speed?: number; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (g.current) g.current.position.y = Math.sin(clock.elapsedTime * speed) * amp;
  });
  return <group ref={g}>{children}</group>;
}

function Flicker({ color, intensity = 3, distance = 6, y = 1 }: { color: string; intensity?: number; distance?: number; y?: number }) {
  const l = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    if (l.current) l.current.intensity = intensity * (0.8 + Math.sin(clock.elapsedTime * 13) * 0.1 + Math.sin(clock.elapsedTime * 7.3) * 0.1);
  });
  return <pointLight ref={l} color={color} intensity={intensity} distance={distance} position-y={y} />;
}

function Tree({ x, z, s = 1, leaf = '#2f7a3a', trunk = '#5a3a22' }: { x: number; z: number; s?: number; leaf?: string; trunk?: string }) {
  const m = useMemo(() => ({ t: mat(trunk), l: mat(leaf, { flatShading: true }) }), [leaf, trunk]);
  return (
    <group position={[x, 0, z]} scale={s}>
      <mesh material={m.t} position-y={0.6}>
        <cylinderGeometry args={[0.12, 0.18, 1.2, 7]} />
      </mesh>
      <mesh material={m.l} position-y={1.55}>
        <coneGeometry args={[0.75, 1.5, 7]} />
      </mesh>
      <mesh material={m.l} position-y={2.15}>
        <coneGeometry args={[0.55, 1.1, 7]} />
      </mesh>
    </group>
  );
}

/* ---------------- 原始時代 ---------------- */

function SacredCrater({ done }: { done: boolean }) {
  const m = useMemo(() => ({ rock: mat('#3d2a20', { flatShading: true }), lava: glow('#ff5a14', 2), trunk: mat('#6a4a2a'), leaf: glow('#5adf6a', 0.35) }), []);
  const sap = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (sap.current) sap.current.rotation.y = Math.sin(clock.elapsedTime * 0.8) * 0.15;
  });
  return (
    <group>
      <mesh material={m.rock} position-y={0.45}>
        <cylinderGeometry args={[1.0, 1.8, 0.9, 10, 1, true]} />
      </mesh>
      <mesh material={m.rock} position-y={0.9} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.75, 1.02, 10]} />
      </mesh>
      <mesh material={done ? mat('#2e1d12') : m.lava} position-y={0.75} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.8, 16]} />
      </mesh>
      {!done && <Flicker color="#ff6a1a" intensity={4} y={1.4} />}
      {done && (
        // 世界樹之種已發芽
        <group ref={sap} position-y={0.75}>
          <mesh material={m.trunk} position-y={0.45}>
            <cylinderGeometry args={[0.05, 0.08, 0.9, 6]} />
          </mesh>
          {[[0, 1.0, 0, 0.32], [0.22, 0.8, 0.1, 0.22], [-0.2, 0.85, -0.08, 0.24]].map(([x, y, z, r], i) => (
            <mesh key={i} material={m.leaf} position={[x, y, z]}>
              <icosahedronGeometry args={[r, 0]} />
            </mesh>
          ))}
          <pointLight color="#7dff9a" intensity={2} distance={4} position-y={1} />
        </group>
      )}
    </group>
  );
}

function TyranoLair({ done }: { done: boolean }) {
  const m = useMemo(() => ({ rock: mat('#4a3a30', { flatShading: true }), hole: new THREE.MeshBasicMaterial({ color: '#0a0604' }), bone: mat('#e8e0cc'), eye: glow('#ff3010', 3) }), []);
  return (
    <group>
      <mesh material={m.rock} position-y={0} scale={[1.6, 1.3, 1.2]}>
        <sphereGeometry args={[1.3, 9, 7, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <mesh material={m.hole} position={[0, 0.55, 1.3]} scale={[1, 0.85, 1]}>
        <circleGeometry args={[0.6, 14]} />
      </mesh>
      {!done &&
        [-0.18, 0.18].map((x) => (
          <mesh key={x} material={m.eye} position={[x, 0.68, 1.32]}>
            <sphereGeometry args={[0.06, 8, 8]} />
          </mesh>
        ))}
      {[[-1.4, 1.2, 0.6], [1.5, 1.0, -0.4], [0.9, 1.6, 1.2]].map(([x, z, r], i) => (
        <mesh key={i} material={m.bone} position={[x, 0.08, z]} rotation={[0, r, Math.PI / 2]}>
          <cylinderGeometry args={[0.06, 0.06, 0.8, 6]} />
        </mesh>
      ))}
      {done && (
        <mesh position={[0, 2.0, 0]} material={glow('#ffd24a', 1.2)}>
          <octahedronGeometry args={[0.22, 0]} />
        </mesh>
      )}
    </group>
  );
}

function PrimalTribe() {
  const m = useMemo(() => ({ hide: mat('#a0603a'), hide2: mat('#c0442e'), wood: mat('#5a3a22'), fire: glow('#ff8a2a', 2.5), totem: mat('#8a3a2a', { flatShading: true }) }), []);
  return (
    <group>
      {[[-1.1, -0.5, m.hide], [1.1, -0.6, m.hide2], [0, -1.4, m.hide]].map(([x, z, mm], i) => (
        <mesh key={i} material={mm as THREE.Material} position={[x as number, 0.65, z as number]}>
          <coneGeometry args={[0.6, 1.3, 7]} />
        </mesh>
      ))}
      {[0, 1, 2].map((i) => (
        <mesh key={i} material={m.wood} position={[0, 0.08, 0.5]} rotation={[0, (i * Math.PI) / 3, Math.PI / 2]}>
          <cylinderGeometry args={[0.05, 0.05, 0.7, 6]} />
        </mesh>
      ))}
      <Bob amp={0.05} speed={9}>
        <mesh material={m.fire} position={[0, 0.35, 0.5]}>
          <coneGeometry args={[0.2, 0.5, 6]} />
        </mesh>
      </Bob>
      <Flicker color="#ffa040" intensity={3.5} distance={6} y={0.8} />
      <mesh material={m.totem} position={[1.4, 0.9, 0.6]}>
        <cylinderGeometry args={[0.18, 0.22, 1.8, 6]} />
      </mesh>
    </group>
  );
}

/* ---------------- 中世紀王國 ---------------- */

function Castle({ done }: { done: boolean }) {
  const m = useMemo(() => ({ wall: mat('#b6ad9c'), roof: mat('#3b5aa8'), flag: mat('#c0283a', { side: THREE.DoubleSide }), gate: mat('#4a3424') }), []);
  return (
    <group>
      <mesh material={m.wall} position-y={0.9}>
        <boxGeometry args={[2.2, 1.8, 1.6]} />
      </mesh>
      <mesh material={m.gate} position={[0, 0.45, 0.81]}>
        <planeGeometry args={[0.6, 0.9]} />
      </mesh>
      {[[-1.1, -0.8], [1.1, -0.8], [-1.1, 0.8], [1.1, 0.8]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh material={m.wall} position-y={1.2}>
            <cylinderGeometry args={[0.32, 0.36, 2.4, 10]} />
          </mesh>
          <mesh material={m.roof} position-y={2.7}>
            <coneGeometry args={[0.42, 0.7, 10]} />
          </mesh>
        </group>
      ))}
      <mesh material={m.wall} position-y={2.2}>
        <boxGeometry args={[0.9, 1.0, 0.9]} />
      </mesh>
      <mesh material={m.roof} position-y={3.05}>
        <coneGeometry args={[0.7, 0.8, 4]} />
      </mesh>
      <mesh material={m.flag} position={[0.25, 3.55, 0]}>
        <planeGeometry args={[0.5, 0.3]} />
      </mesh>
      {done && (
        <Spin speed={0.6}>
          <mesh material={glow('#ffd24a', 1.6)} rotation-x={-Math.PI / 2} position-y={0.05}>
            <ringGeometry args={[1.9, 2.05, 48]} />
          </mesh>
        </Spin>
      )}
    </group>
  );
}

function Cathedral({ done }: { done: boolean }) {
  const m = useMemo(() => ({ stone: mat('#8c8478'), roof: mat('#4a4058'), rose: glow('#b070ff', 1.8), dark: new THREE.MeshBasicMaterial({ color: '#2a0a3a', transparent: true, opacity: 0.35, depthWrite: false }) }), []);
  return (
    <group>
      <mesh material={m.stone} position-y={1.1}>
        <boxGeometry args={[1.8, 2.2, 2.4]} />
      </mesh>
      <mesh material={m.roof} position-y={2.6} rotation-z={Math.PI / 4} scale={[1, 1, 1.7]}>
        <boxGeometry args={[1.3, 1.3, 1.4]} />
      </mesh>
      <mesh material={m.stone} position={[0, 2.2, 1.0]}>
        <boxGeometry args={[0.8, 4.4, 0.8]} />
      </mesh>
      <mesh material={m.roof} position={[0, 4.9, 1.0]}>
        <coneGeometry args={[0.6, 1.4, 4]} />
      </mesh>
      <mesh material={m.rose} position={[0, 2.8, 1.41]}>
        <circleGeometry args={[0.28, 16]} />
      </mesh>
      {!done && (
        <Spin speed={0.5}>
          <mesh material={m.dark} position-y={1.5}>
            <sphereGeometry args={[2.0, 16, 12]} />
          </mesh>
        </Spin>
      )}
    </group>
  );
}

function MysticForest({ done }: { done: boolean }) {
  const fog = useMemo(() => new THREE.MeshBasicMaterial({ color: '#d8e8f0', transparent: true, opacity: 0.18, depthWrite: false }), []);
  const fairy = useMemo(() => glow(done ? '#ffe68a' : '#8ab8ff', done ? 3 : 1.4), [done]);
  return (
    <group>
      <Tree x={-0.9} z={-0.4} s={1.1} leaf="#25603a" />
      <Tree x={0.8} z={-0.7} s={1.3} leaf="#2a6a44" />
      <Tree x={0.1} z={0.6} s={0.9} leaf="#1f5a34" />
      <Tree x={-0.3} z={-1.4} s={1.2} leaf="#2a6a44" />
      {[0, 1, 2].map((i) => (
        <mesh key={i} material={fog} position={[(i - 1) * 0.9, 0.4, 0.3 - i * 0.5]} scale={[1.4, 0.5, 1]}>
          <sphereGeometry args={[0.9, 12, 8]} />
        </mesh>
      ))}
      <Spin speed={0.7}>
        {Array.from({ length: 6 }, (_, i) => {
          const a = (i / 6) * Math.PI * 2;
          return (
            <Bob key={i} amp={0.2} speed={1.5 + i * 0.3}>
              <mesh material={fairy} position={[Math.cos(a) * 1.2, 1.2 + (i % 3) * 0.35, Math.sin(a) * 1.2]}>
                <sphereGeometry args={[0.06, 8, 8]} />
              </mesh>
            </Bob>
          );
        })}
      </Spin>
      {done && <pointLight color="#ffe68a" intensity={2.5} distance={5} position-y={1.5} />}
    </group>
  );
}

/* ---------------- 百年蒸汽祭 ---------------- */

function StarGate() {
  const m = useMemo(() => ({ base: mat('#7a6a5a', { metalness: 0.4 }), ring: mat('#c89a4a', { metalness: 0.8, roughness: 0.3 }), swirl: new THREE.MeshBasicMaterial({ color: '#6ac8ff', transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }) }), []);
  return (
    <group>
      <mesh material={m.base} position-y={0.15}>
        <cylinderGeometry args={[1.5, 1.6, 0.3, 24]} />
      </mesh>
      <group position-y={1.55}>
        <mesh material={m.ring}>
          <torusGeometry args={[1.0, 0.1, 10, 40]} />
        </mesh>
        <Spin speed={2} axis="z">
          <mesh material={m.swirl}>
            <circleGeometry args={[0.92, 32, 0, Math.PI * 1.5]} />
          </mesh>
        </Spin>
        <pointLight color="#6ac8ff" intensity={3} distance={5} />
      </group>
    </group>
  );
}

function ClockMuseum() {
  const m = useMemo(() => ({ wall: mat('#b88a66'), roof: mat('#5a6a8a'), col: mat('#efe6d4'), face: mat('#f8efd8'), gear: mat('#c89a4a', { metalness: 0.8, roughness: 0.3 }) }), []);
  return (
    <group>
      <mesh material={m.wall} position-y={1.1}>
        <boxGeometry args={[2.6, 2.2, 1.6]} />
      </mesh>
      <mesh material={m.roof} position-y={2.5} rotation-y={Math.PI / 4}>
        <coneGeometry args={[1.9, 0.9, 4]} />
      </mesh>
      {[-0.9, -0.3, 0.3, 0.9].map((x) => (
        <mesh key={x} material={m.col} position={[x, 0.9, 0.9]}>
          <cylinderGeometry args={[0.1, 0.1, 1.8, 8]} />
        </mesh>
      ))}
      <mesh material={m.face} position={[0, 1.85, 0.82]}>
        <circleGeometry args={[0.38, 24]} />
      </mesh>
      <group position={[0, 1.85, 0.84]}>
        <Spin speed={0.8} axis="z">
          <mesh material={m.gear}>
            <boxGeometry args={[0.04, 0.32, 0.02]} />
          </mesh>
        </Spin>
      </group>
    </group>
  );
}

function Tavern() {
  const m = useMemo(() => ({ wall: mat('#d8c0a0'), beam: mat('#5a3a22'), roof: mat('#8a3a2a'), win: glow('#ffc870', 1.4), barrel: mat('#7a5030') }), []);
  return (
    <group>
      <mesh material={m.wall} position-y={0.9}>
        <boxGeometry args={[2.2, 1.8, 1.6]} />
      </mesh>
      <mesh material={m.roof} position-y={2.15} rotation-z={Math.PI / 4} scale={[1, 1, 1.25]}>
        <boxGeometry args={[1.25, 1.25, 1.4]} />
      </mesh>
      {[-0.55, 0.55].map((x) => (
        <mesh key={x} material={m.win} position={[x, 1.0, 0.81]}>
          <planeGeometry args={[0.45, 0.45]} />
        </mesh>
      ))}
      <mesh material={m.beam} position={[1.25, 1.5, 0.6]}>
        <boxGeometry args={[0.5, 0.35, 0.05]} />
      </mesh>
      {[[-1.4, 0.7], [-1.6, 0.2], [1.5, 0.9]].map(([x, z], i) => (
        <mesh key={i} material={m.barrel} position={[x, 0.3, z]}>
          <cylinderGeometry args={[0.25, 0.25, 0.6, 12]} />
        </mesh>
      ))}
      <pointLight color="#ffc870" intensity={2} distance={4} position={[0, 1, 1.4]} />
    </group>
  );
}

/* ---------------- 機械廢土／穹頂綠洲 ---------------- */

function RuinCenter({ oasis }: { oasis: boolean }) {
  const m = useMemo(
    () => ({ dead: mat('#3a3028', { flatShading: true }), trunk: mat('#6a4a2a'), leaf: mat('#3a9a4a', { flatShading: true }), leaf2: mat('#4ab85a', { flatShading: true }), stone: mat('#8a8478'), sword: glow('#bfe8ff', 2.2) }),
    [],
  );
  if (!oasis)
    return (
      <group>
        <mesh material={m.dead} position-y={1.0} rotation-z={0.08}>
          <cylinderGeometry args={[0.18, 0.35, 2.0, 7]} />
        </mesh>
        {[[0.5, 1.7, 0.7], [-0.45, 1.5, -0.8], [0.1, 2.0, 0.3]].map(([x, y, r], i) => (
          <mesh key={i} material={m.dead} position={[x, y, 0]} rotation-z={r}>
            <cylinderGeometry args={[0.04, 0.08, 0.9, 5]} />
          </mesh>
        ))}
        {[[-1.2, 0.8], [1.1, -0.6]].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.02, z]} rotation-x={-Math.PI / 2}>
            <circleGeometry args={[0.5, 14]} />
            <meshStandardMaterial color="#5a6a50" roughness={0.1} metalness={0.3} />
          </mesh>
        ))}
      </group>
    );
  // 綠洲：巨大的世界樹與聖劍台座
  return (
    <group>
      <mesh material={m.trunk} position-y={1.6}>
        <cylinderGeometry args={[0.35, 0.6, 3.2, 9]} />
      </mesh>
      {[[0, 3.6, 0, 1.4, m.leaf], [1.0, 3.1, 0.3, 1.0, m.leaf2], [-1.0, 3.2, -0.2, 1.1, m.leaf2], [0.2, 4.4, -0.3, 0.9, m.leaf]].map(([x, y, z, r, mm], i) => (
        <mesh key={i} material={mm as THREE.Material} position={[x as number, y as number, z as number]}>
          <icosahedronGeometry args={[r as number, 1]} />
        </mesh>
      ))}
      <mesh material={m.stone} position={[0, 0.25, 1.2]}>
        <boxGeometry args={[0.7, 0.5, 0.5]} />
      </mesh>
      <Bob amp={0.06} speed={2}>
        <mesh material={m.sword} position={[0, 0.95, 1.2]}>
          <boxGeometry args={[0.08, 0.9, 0.03]} />
        </mesh>
      </Bob>
      <pointLight color="#bfe8ff" intensity={2.5} distance={4} position={[0, 1.2, 1.3]} />
    </group>
  );
}

function Factory() {
  const m = useMemo(() => ({ wall: mat('#6a5a4c', { metalness: 0.4 }), rust: mat('#8a4a2a', { metalness: 0.5 }), dark: mat('#2a2622'), red: glow('#ff3020', 2) }), []);
  const smoke = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    smoke.current?.children.forEach((c, i) => {
      const k = (clock.elapsedTime * 0.25 + i / 4) % 1;
      c.position.y = 3.2 + k * 2;
      c.scale.setScalar(0.4 + k);
      ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.4 * (1 - k);
    });
  });
  return (
    <group>
      <mesh material={m.wall} position-y={1.1}>
        <boxGeometry args={[2.8, 2.2, 1.8]} />
      </mesh>
      <mesh material={m.rust} position={[0, 2.3, 0]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.9, 0.9, 2.8, 3, 1, false, 0, Math.PI]} />
      </mesh>
      {[-0.8, 0.6].map((x) => (
        <mesh key={x} material={m.rust} position={[x, 2.6, -0.5]}>
          <cylinderGeometry args={[0.2, 0.25, 1.8, 10]} />
        </mesh>
      ))}
      <mesh material={m.dark} position={[0, 0.6, 0.91]}>
        <planeGeometry args={[1.0, 1.2]} />
      </mesh>
      <mesh material={m.red} position={[0, 1.5, 0.92]}>
        <circleGeometry args={[0.1, 10]} />
      </mesh>
      <group ref={smoke} position={[-0.8, 0, -0.5]}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.35, 8, 6]} />
            <meshBasicMaterial color="#5a5450" transparent opacity={0.3} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function ThermalStation({ done }: { done: boolean }) {
  const m = useMemo(() => ({ steel: mat('#7a8490', { metalness: 0.6, roughness: 0.4 }), pipe: mat('#8a5a3a', { metalness: 0.5 }) }), []);
  const core = useMemo(() => glow(done ? '#5ae8ff' : '#ff5030', done ? 2.4 : 1.2), [done]);
  return (
    <group>
      <mesh material={m.steel} position-y={1.2}>
        <cylinderGeometry args={[0.7, 0.9, 2.4, 12]} />
      </mesh>
      <Bob amp={done ? 0.12 : 0.02} speed={done ? 3 : 1}>
        <mesh material={core} position-y={2.75}>
          <sphereGeometry args={[0.45, 18, 14]} />
        </mesh>
      </Bob>
      {[0, 1, 2].map((i) => (
        <mesh key={i} material={m.pipe} position={[Math.cos(i * 2.1) * 1.1, 0.35, Math.sin(i * 2.1) * 1.1]} rotation-y={-i * 2.1} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.12, 0.12, 0.8, 8]} />
        </mesh>
      ))}
      <pointLight color={done ? '#5ae8ff' : '#ff5030'} intensity={done ? 3 : 1.5} distance={5} position-y={2.8} />
    </group>
  );
}

/* ---------------- 時砂之庭 ---------------- */

export function Gatekeeper({ at = [-0.9, 0, 0.3] as [number, number, number] }: { at?: [number, number, number] }) {
  // 沙漏守門人：披著長袍、提著沙漏燈的身影（站在星燈旁）
  const m = useMemo(() => ({ robe: mat('#3a3458'), hood: mat('#2a2444'), lamp: glow('#ffe6a0', 2.2), sand: mat('#d8b878') }), []);
  return (
    <group position={at}>
      <mesh material={m.robe} position-y={0.75}>
        <coneGeometry args={[0.45, 1.5, 12]} />
      </mesh>
      <mesh material={m.hood} position-y={1.62}>
        <sphereGeometry args={[0.24, 14, 12]} />
      </mesh>
      <Bob amp={0.04} speed={1.5}>
        <group position={[0.42, 0.9, 0.15]}>
          <mesh material={m.lamp}>
            <octahedronGeometry args={[0.12, 0]} />
          </mesh>
          <pointLight color="#ffe6a0" intensity={1.5} distance={3} />
        </group>
      </Bob>
    </group>
  );
}

function GateHub() {
  const cols = ['#ff7a3a', '#7a5aff', '#ffc84a', '#4ae0a0', '#b0a0ff'];
  const base = useMemo(() => mat('#6a5a7a', { metalness: 0.4 }), []);
  return (
    <group>
      <mesh material={base} position-y={0.1}>
        <cylinderGeometry args={[1.6, 1.7, 0.2, 32]} />
      </mesh>
      <Spin speed={0.25}>
        {cols.map((c, i) => {
          const a = (i / cols.length) * Math.PI * 2;
          return (
            <group key={i} position={[Math.cos(a) * 1.2, 0.85, Math.sin(a) * 1.2]} rotation-y={-a + Math.PI / 2}>
              <mesh>
                <torusGeometry args={[0.45, 0.05, 8, 24]} />
                <meshStandardMaterial color={c} emissive={c} emissiveIntensity={1.4} />
              </mesh>
            </group>
          );
        })}
      </Spin>
    </group>
  );
}

function OmegaRift() {
  const hole = useMemo(() => new THREE.MeshBasicMaterial({ color: '#050208' }), []);
  const ring = useMemo(() => new THREE.MeshBasicMaterial({ color: '#9a5cff', transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }), []);
  return (
    <group>
      <mesh material={hole} rotation-x={-Math.PI / 2} position-y={0.03}>
        <circleGeometry args={[1.3, 32]} />
      </mesh>
      <Spin speed={1.2}>
        <mesh material={ring} rotation-x={-Math.PI / 2} position-y={0.05}>
          <ringGeometry args={[1.3, 1.6, 32, 1, 0, Math.PI * 1.6]} />
        </mesh>
      </Spin>
      <Spin speed={-0.7}>
        {[0.8, 1.6, 2.4].map((y, i) => (
          <mesh key={i} material={ring} position-y={y} rotation-x={Math.PI / 2 + 0.2 * i}>
            <torusGeometry args={[0.9 - i * 0.2, 0.025, 6, 40]} />
          </mesh>
        ))}
      </Spin>
      <pointLight color="#9a5cff" intensity={4} distance={7} position-y={1.2} />
    </group>
  );
}

export function LandmarkModel({ id, done, oasis }: { id: string; done: boolean; oasis: boolean }) {
  switch (id) {
    case 'sacred_crater':
      return <SacredCrater done={done} />;
    case 'tyrano_lair':
      return <TyranoLair done={done} />;
    case 'primal_tribe':
      return <PrimalTribe />;
    case 'guardia_castle_past':
      return <Castle done={done} />;
    case 'cathedral_shadows':
      return <Cathedral done={done} />;
    case 'mystic_forest':
      return <MysticForest done={done} />;
    case 'teleport_stage':
      return <StarGate />;
    case 'millennium_vault':
      return <ClockMuseum />;
    case 'fair_tavern':
      return <Tavern />;
    case 'eden_oasis':
      return <RuinCenter oasis={oasis} />;
    case 'derelict_factory':
      return <Factory />;
    case 'thermal_power_station':
      return <ThermalStation done={done} />;
    case 'eternal_streetlamp':
      return <Gatekeeper />;
    case 'dimensional_gate_hub':
      return <GateHub />;
    case 'omega_abyss':
      return <OmegaRift />;
    default:
      return null;
  }
}

/** 地標位置（x, z）與玩家出現的位置。地標彼此拉開，避開背景擺設 */
export const WORLD_LAYOUT: Record<string, { landmarks: Record<string, [number, number]>; spawn: [number, number] }> = {
  BC_65M: { landmarks: { sacred_crater: [-5.5, -2.5], tyrano_lair: [5.5, -3.5], primal_tribe: [-4.5, 3.0] }, spawn: [2.0, 3.6] },
  AD_600: { landmarks: { guardia_castle_past: [-5.5, -3.5], cathedral_shadows: [5.0, -4.0], mystic_forest: [-4.5, 3.0] }, spawn: [2.5, 3.4] },
  AD_1000: { landmarks: { teleport_stage: [-4.5, -2.5], millennium_vault: [4.5, -4.5], fair_tavern: [5.5, 2.2] }, spawn: [-1.0, 3.6] },
  AD_2300: { landmarks: { eden_oasis: [0, -4.5], derelict_factory: [6.0, -3.0], thermal_power_station: [-6.0, -2.5] }, spawn: [0.5, 3.6] },
  END_OF_TIME: { landmarks: { eternal_streetlamp: [7.0, -5.0], dimensional_gate_hub: [-5.0, -3.0], omega_abyss: [0, -6.0] }, spawn: [0, 3.5] },
};

/** 地標對應的因果（完成後地標外觀會改變、顯示「已改寫」） */
export const LANDMARK_FLAG: Record<string, string> = {
  sacred_crater: 'seed_planted',
  tyrano_lair: 'tame_tyrano',
  guardia_castle_past: 'royal_treasury_seal',
  cathedral_shadows: 'dryad_rescue',
  mystic_forest: 'dryad_rescue',
  derelict_factory: 'repair_generator',
  thermal_power_station: 'repair_generator',
};

/** 地標大小（點擊範圍與走過去要停在多遠） */
export const LANDMARK_RADIUS: Record<string, number> = {
  sacred_crater: 1.8, tyrano_lair: 2.0, primal_tribe: 1.7, guardia_castle_past: 1.9, cathedral_shadows: 1.8, mystic_forest: 1.6,
  teleport_stage: 1.6, millennium_vault: 1.7, fair_tavern: 1.6, eden_oasis: 1.6, derelict_factory: 1.9, thermal_power_station: 1.4,
  eternal_streetlamp: 1.3, dimensional_gate_hub: 1.8, omega_abyss: 1.7,
};
