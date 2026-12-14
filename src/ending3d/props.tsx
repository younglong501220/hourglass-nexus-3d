import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { TRef, smooth, clamp01 } from './director';
import type { V3 } from './endingData';

/** 圓形光點貼圖：讓煙火與光粒是圓的，而不是方塊 */
let spriteTex: THREE.CanvasTexture | null = null;
function dotSprite() {
  if (spriteTex) return spriteTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.8)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  spriteTex = new THREE.CanvasTexture(c);
  return spriteTex;
}

const additive = (color: string, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

/** 世界樹：從 from 秒開始，到 to 秒長成巨樹（原點在地面） */
export function WorldTree({ tRef, from, to, pos }: { tRef: TRef; from: number; to: number; pos: V3 }) {
  const g = useRef<THREE.Group>(null);
  const motes = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const n = 140;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1 + Math.random() * 3.6;
      arr[i * 3] = Math.cos(a) * r;
      arr[i * 3 + 1] = 4 + Math.random() * 7;
      arr[i * 3 + 2] = Math.sin(a) * r;
    }
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return gg;
  }, []);
  const leaf = useMemo(() => new THREE.MeshStandardMaterial({ color: '#43a85a', emissive: '#1f7a40', emissiveIntensity: 0.45, flatShading: true, roughness: 0.8 }), []);
  const bark = useMemo(() => new THREE.MeshStandardMaterial({ color: '#6a4a2c', roughness: 1, flatShading: true }), []);
  const canopy: [number, number, number, number][] = [
    [0, 9.2, 0, 3.4],
    [2.8, 8.2, 0.6, 2.6],
    [-2.9, 8.0, -0.4, 2.7],
    [0.6, 8.0, 2.9, 2.5],
    [-0.8, 8.2, -2.9, 2.6],
    [1.2, 10.8, -0.6, 2.2],
    [-1.6, 10.4, 1.0, 2.0],
  ];
  useFrame((_, dt) => {
    const t = tRef.current;
    const k = smooth((t - from) / (to - from));
    if (g.current) {
      g.current.visible = t >= from;
      g.current.scale.setScalar(Math.max(0.01, k));
    }
    if (motes.current) {
      const arr = geo.attributes.position.array as Float32Array;
      for (let i = 1; i < arr.length; i += 3) {
        arr[i] += Math.min(dt, 0.05) * 0.7;
        if (arr[i] > 12.5) arr[i] = 4;
      }
      geo.attributes.position.needsUpdate = true;
    }
  });
  return (
    <group position={pos}>
      <group ref={g} visible={false}>
        <mesh material={bark} position-y={3}>
          <cylinderGeometry args={[0.55, 1.1, 6, 10]} />
        </mesh>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const a = (i / 6) * Math.PI * 2;
          return (
            <mesh key={i} material={bark} position={[Math.cos(a) * 1.3, 0.35, Math.sin(a) * 1.3]} rotation={[Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1]}>
              <coneGeometry args={[0.4, 2.6, 6]} />
            </mesh>
          );
        })}
        {[0, 1, 2, 3].map((i) => {
          const a = (i / 4) * Math.PI * 2 + 0.4;
          return (
            <mesh key={i} material={bark} position={[Math.cos(a) * 0.9, 6.4, Math.sin(a) * 0.9]} rotation={[Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9]}>
              <cylinderGeometry args={[0.18, 0.32, 3, 6]} />
            </mesh>
          );
        })}
        {canopy.map(([x, y, z, r], i) => (
          <mesh key={i} material={leaf} position={[x, y, z]}>
            <icosahedronGeometry args={[r, 1]} />
          </mesh>
        ))}
        {[[1.4, 7.4, 2.6], [-2.4, 7.0, 1.8], [2.8, 8.6, -1.6], [-1.2, 7.4, -3]].map(([x, y, z], i) => (
          <mesh key={i} position={[x, y, z]}>
            <sphereGeometry args={[0.22, 10, 8]} />
            <meshStandardMaterial color="#ffe08a" emissive="#ffc23a" emissiveIntensity={1.8} />
          </mesh>
        ))}
        <points ref={motes} geometry={geo}>
          <pointsMaterial color="#c8ffd8" size={0.16} transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} />
        </points>
        <pointLight position={[0, 8, 1]} color="#c8ffd8" intensity={8} distance={26} />
      </group>
    </group>
  );
}

/** 灰濛濛的酸雨，到了 until 秒就停 */
export function Rain({ tRef, until }: { tRef: TRef; until: number }) {
  const pts = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const n = 320;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 26;
      arr[i * 3 + 1] = Math.random() * 12;
      arr[i * 3 + 2] = Math.random() * 24 - 10;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return g;
  }, []);
  const mat = useMemo(() => new THREE.PointsMaterial({ color: '#b9c8c2', size: 0.07, transparent: true, opacity: 0.7, depthWrite: false }), []);
  useFrame((_, dt) => {
    const t = tRef.current;
    if (pts.current) pts.current.visible = t < until;
    if (t >= until) return;
    mat.opacity = 0.7 * (1 - smooth((t - (until - 1.2)) / 1.2));
    const arr = geo.attributes.position.array as Float32Array;
    for (let i = 1; i < arr.length; i += 3) {
      arr[i] -= Math.min(dt, 0.05) * 14;
      if (arr[i] < 0) arr[i] = 12;
    }
    geo.attributes.position.needsUpdate = true;
  });
  return <points ref={pts} geometry={geo} material={mat} />;
}

/** 倖存者的穹頂：半透明的玻璃罩 */
export function Dome({ pos }: { pos: V3 }) {
  return (
    <group position={pos}>
      <mesh>
        <sphereGeometry args={[5, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#bfe9ff" transparent opacity={0.16} side={THREE.DoubleSide} depthWrite={false} metalness={0.3} roughness={0.2} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.05}>
        <torusGeometry args={[5, 0.18, 8, 48]} />
        <meshStandardMaterial color="#6a7480" metalness={0.5} roughness={0.5} />
      </mesh>
      <mesh position={[3.6, 1.1, 3.4]} rotation-y={0.75}>
        <boxGeometry args={[1.6, 2.2, 0.3]} />
        <meshStandardMaterial color="#2a3038" emissive="#4ab8ff" emissiveIntensity={0.3} />
      </mesh>
    </group>
  );
}

/** 時光船：銅色船身，繞著一圈會轉的金色光環 */
export function TimeShip({ tRef, appear, land, depart, pos }: { tRef: TRef; appear: number; land: number; depart: number; pos: V3 }) {
  const g = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const t = tRef.current;
    if (!g.current) return;
    g.current.visible = t >= appear;
    let y = 0;
    if (t < land) y = 12 * (1 - smooth((t - appear) / (land - appear)));
    else if (t < depart) y = Math.sin(t * 2) * 0.06;
    else y = smooth((t - depart) / 4) * 24;
    g.current.position.set(pos[0], pos[2] * 0 + y + 0.2, pos[2]);
    g.current.rotation.y = 0.5 + Math.sin(t * 0.6) * 0.08;
    g.current.rotation.z = t >= depart ? -smooth((t - depart) / 2) * 0.35 : 0;
    if (ring.current) ring.current.rotation.z += 0.03;
  });
  return (
    <group ref={g} visible={false} scale={0.75}>
      <mesh scale={[2.2, 0.8, 1.3]} position-y={0.8}>
        <sphereGeometry args={[1, 24, 16]} />
        <meshStandardMaterial color="#c88a52" metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh position={[0.3, 1.45, 0]} scale={[1, 0.8, 0.8]}>
        <sphereGeometry args={[0.7, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#9fe0ff" emissive="#4ab8ff" emissiveIntensity={0.6} transparent opacity={0.8} />
      </mesh>
      <mesh ref={ring} position-y={0.8} rotation-x={Math.PI / 2 - 0.15} material={additive('#ffd27a', 0.9)}>
        <torusGeometry args={[2.9, 0.07, 8, 64]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[-1.9, 0.9, s * 0.9]} rotation-z={Math.PI / 2}>
          <coneGeometry args={[0.35, 0.9, 10]} />
          <meshBasicMaterial color="#ffb040" />
        </mesh>
      ))}
      <pointLight position={[0, 0.6, 0]} color="#ffd27a" intensity={6} distance={12} />
    </group>
  );
}

/** 時空的視窗：圈住一片灰色廢土的影像 */
export function GrayWindow({ tRef, from, pos, yaw }: { tRef: TRef; from: number; pos: V3; yaw: number }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    const t = tRef.current;
    if (!g.current) return;
    g.current.visible = t >= from;
    g.current.scale.setScalar(Math.max(0.01, smooth((t - from) / 1.4)));
  });
  return (
    <group position={pos} rotation-y={yaw}>
      <group ref={g} visible={false}>
        <mesh material={additive('#9ad8ff', 0.95)}>
          <torusGeometry args={[2, 0.1, 8, 48]} />
        </mesh>
        <mesh>
          <circleGeometry args={[1.95, 40]} />
          <meshBasicMaterial color="#7d8a87" />
        </mesh>
        <mesh position-z={0.01} position-y={-0.9}>
          <planeGeometry args={[3.7, 0.7]} />
          <meshBasicMaterial color="#4f5a57" />
        </mesh>
        <mesh position={[0.5, 0.3, 0.02]}>
          <circleGeometry args={[0.45, 20]} />
          <meshBasicMaterial color="#9aa6a2" />
        </mesh>
      </group>
    </group>
  );
}

/** 插在白沙裡的劍 */
export function PlantedSword({ tRef, from, pos }: { tRef: TRef; from: number; pos: V3 }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    const t = tRef.current;
    if (!g.current) return;
    g.current.visible = t >= from;
    g.current.position.y = 0.05 + (1 - smooth((t - from) / 0.3)) * 1.4;
  });
  return (
    <group position={pos}>
      <group ref={g} visible={false} rotation-z={0.08}>
        <mesh position-y={0.55}>
          <boxGeometry args={[0.1, 1.1, 0.03]} />
          <meshStandardMaterial color="#d8e6f2" metalness={0.8} roughness={0.25} emissive="#4ab8ff" emissiveIntensity={0.25} />
        </mesh>
        <mesh position-y={1.12}>
          <boxGeometry args={[0.42, 0.07, 0.07]} />
          <meshStandardMaterial color="#c89a3a" metalness={0.7} roughness={0.4} />
        </mesh>
        <mesh position-y={1.32}>
          <cylinderGeometry args={[0.035, 0.035, 0.34, 8]} />
          <meshStandardMaterial color="#5a3a22" />
        </mesh>
      </group>
    </group>
  );
}

/** 薇洛留下的護目鏡 */
export function Goggles({ tRef, from, pos }: { tRef: TRef; from: number; pos: V3 }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (g.current) g.current.visible = tRef.current >= from;
  });
  return (
    <group ref={g} position={pos} visible={false} rotation-x={-Math.PI / 2}>
      {[-0.16, 0.16].map((x) => (
        <mesh key={x} position={[x, 0, 0]}>
          <torusGeometry args={[0.13, 0.035, 8, 20]} />
          <meshStandardMaterial color="#c89a3a" metalness={0.8} roughness={0.35} emissive="#ff9a3a" emissiveIntensity={0.3} />
        </mesh>
      ))}
      <mesh position={[0, 0, -0.01]}>
        <boxGeometry args={[0.7, 0.04, 0.02]} />
        <meshStandardMaterial color="#6a4a2c" />
      </mesh>
    </group>
  );
}

/** 時間盡頭的星燈：結局二後半會越來越亮 */
export function LampGlow({ tRef, from, pos }: { tRef: TRef; from: number; pos: V3 }) {
  const l = useRef<THREE.PointLight>(null);
  useFrame(() => {
    if (l.current) l.current.intensity = 2 + smooth((tRef.current - from) / 4) * 14;
  });
  return <pointLight ref={l} position={pos} color="#ffe6a0" intensity={2} distance={16} />;
}

/** 黑潮：從噬時虛核往外擴張的暗紫色球殼，大到把鏡頭也吞進去 */
export function TideShell({ tRef, from, to, hideAt, pos }: { tRef: TRef; from: number; to: number; hideAt: number; pos: V3 }) {
  const m = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const t = tRef.current;
    if (!m.current) return;
    m.current.visible = t >= from && t < hideAt;
    m.current.scale.setScalar(0.5 + smooth((t - from) / (to - from)) * 22);
  });
  return (
    <mesh ref={m} position={pos} visible={false}>
      <sphereGeometry args={[1, 32, 24]} />
      <meshBasicMaterial color="#1c0634" transparent opacity={0.9} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  );
}

/** 轉動的小沙漏（結局三：把隊伍拉回現實的聲音） */
export function MiniHourglass({ tRef, from, to, pos }: { tRef: TRef; from: number; to: number; pos: V3 }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    const t = tRef.current;
    if (!g.current) return;
    g.current.visible = t >= from && t < to + 1;
    const k = smooth((t - from) / 1.2) * (1 - smooth((t - to) / 1));
    g.current.scale.setScalar(Math.max(0.01, k));
    g.current.rotation.y = t * 1.4;
    g.current.position.y = pos[1] + Math.sin(t * 2) * 0.12;
  });
  return (
    <group ref={g} position={pos} visible={false}>
      {[0.7, -0.7].map((y, i) => (
        <mesh key={i} position-y={y} rotation-x={i ? 0 : Math.PI}>
          <coneGeometry args={[0.55, 1.2, 14]} />
          <meshStandardMaterial color="#ffe6a0" emissive="#ffb040" emissiveIntensity={1.1} transparent opacity={0.9} />
        </mesh>
      ))}
      {[1.4, -1.4].map((y) => (
        <mesh key={y} position-y={y}>
          <cylinderGeometry args={[0.7, 0.7, 0.12, 16]} />
          <meshStandardMaterial color="#8a6a3a" metalness={0.6} roughness={0.4} />
        </mesh>
      ))}
      <pointLight color="#ffd27a" intensity={6} distance={10} />
    </group>
  );
}

/** 星界門扉：石砌的圓拱，裡面是一片流動的星空 */
export function StarGate({ tRef, flare, pos }: { tRef: TRef; flare: React.MutableRefObject<number>; pos: V3 }) {
  const disc = useRef<THREE.MeshBasicMaterial>(null);
  const stars = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  const geo = useMemo(() => {
    const n = 90;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * 2.2;
      arr[i * 3] = Math.cos(a) * r;
      arr[i * 3 + 1] = Math.sin(a) * r;
      arr[i * 3 + 2] = 0.02;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return g;
  }, []);
  useFrame((_, dt) => {
    const t = tRef.current;
    flare.current = Math.max(0, flare.current - Math.min(dt, 0.05) * 1.1);
    const f = flare.current;
    if (disc.current) disc.current.opacity = Math.min(1, 0.5 + 0.12 * Math.sin(t * 2) + f * 0.5);
    if (stars.current) stars.current.rotation.z = t * 0.25;
    if (light.current) light.current.intensity = 4 + f * 10;
  });
  return (
    <group position={pos}>
      <mesh position-y={2.6}>
        <torusGeometry args={[2.5, 0.3, 10, 48]} />
        <meshStandardMaterial color="#8a8aa6" roughness={0.9} flatShading />
      </mesh>
      <mesh position-y={2.6}>
        <circleGeometry args={[2.3, 48]} />
        <meshBasicMaterial ref={disc} color="#5a9aff" transparent opacity={0.6} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <group ref={stars} position-y={2.6}>
        <points geometry={geo}>
          <pointsMaterial color="#ffffff" size={0.1} transparent opacity={0.95} depthWrite={false} />
        </points>
      </group>
      {[-2.8, 2.8].map((x) => (
        <mesh key={x} position={[x, 0.7, 0]}>
          <boxGeometry args={[0.7, 1.4, 0.7]} />
          <meshStandardMaterial color="#7a7a96" roughness={1} flatShading />
        </mesh>
      ))}
      <mesh position-y={0.08}>
        <cylinderGeometry args={[3.6, 3.8, 0.16, 32]} />
        <meshStandardMaterial color="#6a6a84" roughness={1} />
      </mesh>
      <pointLight ref={light} position={[0, 2.6, 1.2]} color="#7ad8ff" intensity={4} distance={14} />
    </group>
  );
}

export interface FireworkSpec {
  t: number;
  x: number;
  y: number;
  z: number;
  color: string;
  size: number;
}

/** 一發煙火：先往上竄，到頂端炸開，火花受重力慢慢落下 */
function Firework({ tRef, f }: { tRef: TRef; f: FireworkSpec }) {
  const N = 120;
  const RISE = 1.0;
  const LIFE = 2.9;
  const pts = useRef<THREE.Points>(null);
  const flash = useRef<THREE.Mesh>(null);
  const { geo, dirs } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    const d: THREE.Vector3[] = [];
    for (let i = 0; i < N; i++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      d.push(v.multiplyScalar((5 + Math.random() * 3) * f.size));
    }
    return { geo: g, dirs: d };
  }, []);
  const mat = useMemo(
    () => new THREE.PointsMaterial({ color: f.color, size: 0.5, map: dotSprite(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    [],
  );
  const flashMat = useMemo(() => additive(f.color, 0), []);
  useFrame(() => {
    const t = tRef.current - f.t;
    const vis = t >= 0 && t < RISE + LIFE;
    if (pts.current) pts.current.visible = vis;
    if (flash.current) flash.current.visible = vis;
    if (!vis) return;
    const arr = geo.attributes.position.array as Float32Array;
    if (t < RISE) {
      const k = 1 - Math.pow(1 - t / RISE, 2);
      for (let i = 0; i < N; i++) {
        arr[i * 3] = f.x + (i % 3) * 0.01;
        arr[i * 3 + 1] = f.y * k;
        arr[i * 3 + 2] = f.z;
      }
      mat.opacity = 0.9;
      mat.size = 0.4;
      flashMat.opacity = 0;
    } else {
      const tau = t - RISE;
      const d = (1 - Math.exp(-2.3 * tau)) / 2.3;
      for (let i = 0; i < N; i++) {
        arr[i * 3] = f.x + dirs[i].x * d;
        arr[i * 3 + 1] = f.y + dirs[i].y * d - 0.9 * tau * tau;
        arr[i * 3 + 2] = f.z + dirs[i].z * d;
      }
      const fade = clamp01(tau / LIFE);
      mat.opacity = 1 - fade * fade;
      mat.size = 0.5 * (1 - fade * 0.4);
      flashMat.opacity = Math.max(0, 0.7 - tau * 2.4);
      if (flash.current) flash.current.scale.setScalar(1.2 + tau * 5);
    }
    geo.attributes.position.needsUpdate = true;
  });
  return (
    <>
      <points ref={pts} geometry={geo} material={mat} frustumCulled={false} visible={false} />
      <mesh ref={flash} material={flashMat} position={[f.x, f.y, f.z]} visible={false}>
        <sphereGeometry args={[0.5, 12, 10]} />
      </mesh>
    </>
  );
}

export function FireworkShow({ tRef, shots }: { tRef: TRef; shots: FireworkSpec[] }) {
  const light = useRef<THREE.PointLight>(null);
  const col = useMemo(() => new THREE.Color(), []);
  // 炸開的瞬間讓整個廣場閃一下對應的顏色
  useFrame(() => {
    if (!light.current) return;
    const t = tRef.current;
    let best = 0;
    for (const f of shots) {
      const tau = t - f.t - 1.0;
      if (tau > 0 && tau < 0.9) {
        const k = 1 - tau / 0.9;
        if (k > best) {
          best = k;
          col.set(f.color);
        }
      }
    }
    light.current.intensity = best * 26;
    light.current.color.copy(col);
  });
  return (
    <>
      <pointLight ref={light} position={[0, 7, -2]} intensity={0} distance={40} />
      {shots.map((f, i) => (
        <Firework key={i} tRef={tRef} f={f} />
      ))}
    </>
  );
}
