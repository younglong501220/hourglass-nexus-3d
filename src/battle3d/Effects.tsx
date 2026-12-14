import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';

type V3 = [number, number, number];

export type Fx =
  | { id: number; kind: 'shot'; from: V3; to: V3; color: string; dur: number; size: number }
  | { id: number; kind: 'burst'; at: V3; color: string; dur: number; size: number }
  | { id: number; kind: 'bolt'; at: V3; color: string; dur: number }
  | { id: number; kind: 'ring'; at: V3; color: string; dur: number; size: number }
  | { id: number; kind: 'pillar'; at: V3; dur: number; colors: string[] }
  | { id: number; kind: 'breath'; from: V3; to: V3; color: string; dur: number }
  | { id: number; kind: 'shield'; at: V3; color: string; dur: number }
  | { id: number; kind: 'sparkle'; at: V3; color: string; dur: number }
  | { id: number; kind: 'slash'; at: V3; color: string; dur: number; yaw: number };

export interface FloatNum {
  id: number;
  at: V3;
  text: string;
  kind: 'damage' | 'critical' | 'heal' | 'combo' | 'info';
}

const additive = (color: string, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });

function useLife(dur: number, onDone: () => void) {
  const t = useRef(0);
  const done = useRef(false);
  return (dt: number) => {
    // 一格最多算 1/20 秒：手機卡頓時特效會慢一點播完，而不是整段被跳過
    t.current += Math.min(dt, 0.05);
    const k = Math.min(1, t.current / dur);
    if (k >= 1 && !done.current) {
      done.current = true;
      onDone();
    }
    return k;
  };
}

function Shot({ fx, onDone }: { fx: Extract<Fx, { kind: 'shot' }>; onDone: () => void }) {
  const ref = useRef<THREE.Group>(null);
  const life = useLife(fx.dur, onDone);
  const from = useMemo(() => new THREE.Vector3(...fx.from), []);
  const to = useMemo(() => new THREE.Vector3(...fx.to), []);
  const core = useMemo(() => additive('#ffffff'), []);
  const glow = useMemo(() => additive(fx.color, 0.7), []);
  useFrame((_, dt) => {
    const k = life(dt);
    if (!ref.current) return;
    ref.current.position.lerpVectors(from, to, k);
    ref.current.position.y += Math.sin(k * Math.PI) * 0.4;
    ref.current.scale.setScalar(fx.size * (0.8 + Math.sin(k * 20) * 0.1));
  });
  return (
    <group ref={ref}>
      <mesh material={core}>
        <sphereGeometry args={[0.09, 12, 12]} />
      </mesh>
      <mesh material={glow}>
        <sphereGeometry args={[0.22, 16, 16]} />
      </mesh>
      <pointLight color={fx.color} intensity={3} distance={4} />
    </group>
  );
}

function Burst({ fx, onDone }: { fx: Extract<Fx, { kind: 'burst' }>; onDone: () => void }) {
  const ball = useRef<THREE.Mesh>(null);
  const pts = useRef<THREE.Points>(null);
  const light = useRef<THREE.PointLight>(null);
  const life = useLife(fx.dur, onDone);
  const ballMat = useMemo(() => additive(fx.color, 0.9), []);
  const { geo, vel } = useMemo(() => {
    const n = 60;
    const pos = new Float32Array(n * 3);
    const v: THREE.Vector3[] = [];
    for (let i = 0; i < n; i++) {
      v.push(new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 - 0.2, Math.random() - 0.5).normalize().multiplyScalar(1.5 + Math.random() * 2.5));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return { geo: g, vel: v };
  }, []);
  const ptsMat = useMemo(
    () => new THREE.PointsMaterial({ color: fx.color, size: 0.12 * fx.size, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    [],
  );
  useFrame((_, dt) => {
    const k = life(dt);
    const e = 1 - Math.pow(1 - k, 3);
    if (ball.current) {
      ball.current.scale.setScalar(fx.size * (0.3 + e * 1.4));
      ballMat.opacity = 0.9 * (1 - k);
    }
    const arr = geo.attributes.position.array as Float32Array;
    vel.forEach((v, i) => {
      arr[i * 3] = v.x * e * fx.size;
      arr[i * 3 + 1] = v.y * e * fx.size - k * k * 0.8;
      arr[i * 3 + 2] = v.z * e * fx.size;
    });
    geo.attributes.position.needsUpdate = true;
    ptsMat.opacity = 1 - k;
    if (light.current) light.current.intensity = 8 * (1 - k);
  });
  return (
    <group position={fx.at}>
      <mesh ref={ball} material={ballMat}>
        <sphereGeometry args={[0.6, 20, 16]} />
      </mesh>
      <points ref={pts} geometry={geo} material={ptsMat} />
      <pointLight ref={light} color={fx.color} intensity={8} distance={8} />
    </group>
  );
}

function Bolt({ fx, onDone }: { fx: Extract<Fx, { kind: 'bolt' }>; onDone: () => void }) {
  const life = useLife(fx.dur, onDone);
  const mat = useMemo(() => new THREE.LineBasicMaterial({ color: fx.color, transparent: true, blending: THREE.AdditiveBlending }), []);
  const line = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(14 * 3), 3));
    return new THREE.Line(g, mat);
  }, []);
  const light = useRef<THREE.PointLight>(null);
  useFrame((_, dt) => {
    const k = life(dt);
    const arr = line.geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < 14; i++) {
      const y = 8 - (i / 13) * 8;
      const j = i === 0 || i === 13 ? 0 : 0.35;
      arr[i * 3] = (Math.random() - 0.5) * j;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = (Math.random() - 0.5) * j;
    }
    line.geometry.attributes.position.needsUpdate = true;
    mat.opacity = k < 0.6 ? (Math.random() > 0.3 ? 1 : 0.2) : 1 - (k - 0.6) / 0.4;
    if (light.current) light.current.intensity = 14 * (1 - k);
  });
  return (
    <group position={fx.at}>
      <primitive object={line} />
      <pointLight ref={light} color={fx.color} intensity={14} distance={10} position-y={1} />
    </group>
  );
}

function Ring({ fx, onDone }: { fx: Extract<Fx, { kind: 'ring' }>; onDone: () => void }) {
  const ref = useRef<THREE.Mesh>(null);
  const mat = useMemo(() => additive(fx.color, 0.9), []);
  const life = useLife(fx.dur, onDone);
  useFrame((_, dt) => {
    const k = life(dt);
    if (ref.current) ref.current.scale.setScalar(fx.size * (0.2 + k * 1.6));
    mat.opacity = 0.9 * (1 - k);
  });
  return (
    <mesh ref={ref} position={fx.at} rotation-x={-Math.PI / 2} material={mat}>
      <ringGeometry args={[0.75, 1, 48]} />
    </mesh>
  );
}

function Sparkle({ fx, onDone }: { fx: Extract<Fx, { kind: 'sparkle' }>; onDone: () => void }) {
  const life = useLife(fx.dur, onDone);
  const { geo, seeds } = useMemo(() => {
    const n = 40;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    return { geo: g, seeds: Array.from({ length: n }, () => [Math.random() * Math.PI * 2, 0.2 + Math.random() * 0.5, Math.random()]) };
  }, []);
  const mat = useMemo(
    () => new THREE.PointsMaterial({ color: fx.color, size: 0.1, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    [],
  );
  const col = useRef<THREE.Mesh>(null);
  const colMat = useMemo(() => additive(fx.color, 0.35), []);
  useFrame((_, dt) => {
    const k = life(dt);
    const arr = geo.attributes.position.array as Float32Array;
    seeds.forEach(([a, r, d], i) => {
      const y = ((k * 1.6 + d) % 1) * 2.2;
      arr[i * 3] = Math.cos(a + k * 6) * r;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = Math.sin(a + k * 6) * r;
    });
    geo.attributes.position.needsUpdate = true;
    mat.opacity = k < 0.8 ? 1 : (1 - k) / 0.2;
    colMat.opacity = 0.35 * Math.sin(k * Math.PI);
  });
  return (
    <group position={fx.at}>
      <points geometry={geo} material={mat} />
      <mesh ref={col} material={colMat} position-y={1.1}>
        <cylinderGeometry args={[0.55, 0.55, 2.2, 24, 1, true]} />
      </mesh>
    </group>
  );
}

function Shield({ fx, onDone }: { fx: Extract<Fx, { kind: 'shield' }>; onDone: () => void }) {
  const life = useLife(fx.dur, onDone);
  const mat = useMemo(() => additive(fx.color, 0.3), []);
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    const k = life(dt);
    mat.opacity = 0.28 * (k < 0.1 ? k / 0.1 : k > 0.8 ? (1 - k) / 0.2 : 1) * (0.85 + Math.sin(k * 40) * 0.15);
    if (ref.current) ref.current.rotation.y += dt;
  });
  return (
    <mesh ref={ref} position={[fx.at[0], fx.at[1] + 0.85, fx.at[2]]} material={mat}>
      <icosahedronGeometry args={[0.95, 1]} />
    </mesh>
  );
}

function Slash({ fx, onDone }: { fx: Extract<Fx, { kind: 'slash' }>; onDone: () => void }) {
  const life = useLife(fx.dur, onDone);
  const mat = useMemo(() => additive(fx.color, 1), []);
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    const k = life(dt);
    mat.opacity = 1 - k;
    if (ref.current) {
      ref.current.scale.set(0.6 + k * 1.2, 0.6 + k * 1.2, 1);
      ref.current.rotation.z = -0.8 + k * 0.6;
    }
  });
  return (
    <group position={fx.at} rotation-y={fx.yaw}>
      <mesh ref={ref} material={mat}>
        <ringGeometry args={[0.7, 0.82, 32, 1, 0, Math.PI * 0.8]} />
      </mesh>
    </group>
  );
}

function Breath({ fx, onDone }: { fx: Extract<Fx, { kind: 'breath' }>; onDone: () => void }) {
  const life = useLife(fx.dur, onDone);
  const n = 90;
  const from = useMemo(() => new THREE.Vector3(...fx.from), []);
  const to = useMemo(() => new THREE.Vector3(...fx.to), []);
  const { geo, seeds } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    return { geo: g, seeds: Array.from({ length: n }, () => [Math.random(), Math.random() - 0.5, Math.random() - 0.5]) };
  }, []);
  const mat = useMemo(
    () => new THREE.PointsMaterial({ color: fx.color, size: 0.28, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    [],
  );
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    const k = life(dt);
    const arr = geo.attributes.position.array as Float32Array;
    seeds.forEach(([d, a, b], i) => {
      const p = (d + k * 2.2) % 1;
      tmp.lerpVectors(from, to, p);
      arr[i * 3] = tmp.x + a * p * 1.4;
      arr[i * 3 + 1] = tmp.y + b * p * 1.2;
      arr[i * 3 + 2] = tmp.z + b * p * 1.4;
    });
    geo.attributes.position.needsUpdate = true;
    mat.opacity = k > 0.75 ? (1 - k) / 0.25 : 1;
  });
  return <points geometry={geo} material={mat} />;
}

function Pillar({ fx, onDone }: { fx: Extract<Fx, { kind: 'pillar' }>; onDone: () => void }) {
  const life = useLife(fx.dur, onDone);
  const mats = useMemo(() => fx.colors.map((c) => additive(c, 0.6)), []);
  const group = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  useFrame((_, dt) => {
    const k = life(dt);
    const w = Math.sin(Math.min(1, k * 1.3) * Math.PI);
    if (group.current) {
      group.current.rotation.y += dt * 3;
      group.current.children.forEach((c, i) => c.scale.set(w * (1 + i * 0.35), 1, w * (1 + i * 0.35)));
    }
    mats.forEach((m) => (m.opacity = 0.6 * w));
    if (light.current) light.current.intensity = 20 * w;
  });
  return (
    <group position={fx.at}>
      <group ref={group}>
        {mats.map((m, i) => (
          <mesh key={i} material={m} position-y={5}>
            <cylinderGeometry args={[0.6, 0.9, 10, 24, 1, true]} />
          </mesh>
        ))}
      </group>
      <pointLight ref={light} color="#ffffff" intensity={20} distance={14} position-y={1.5} />
    </group>
  );
}

export function FxLayer({ list, onDone }: { list: Fx[]; onDone: (id: number) => void }) {
  return (
    <>
      {list.map((fx) => {
        const done = () => onDone(fx.id);
        switch (fx.kind) {
          case 'shot':
            return <Shot key={fx.id} fx={fx} onDone={done} />;
          case 'burst':
            return <Burst key={fx.id} fx={fx} onDone={done} />;
          case 'bolt':
            return <Bolt key={fx.id} fx={fx} onDone={done} />;
          case 'ring':
            return <Ring key={fx.id} fx={fx} onDone={done} />;
          case 'pillar':
            return <Pillar key={fx.id} fx={fx} onDone={done} />;
          case 'breath':
            return <Breath key={fx.id} fx={fx} onDone={done} />;
          case 'shield':
            return <Shield key={fx.id} fx={fx} onDone={done} />;
          case 'sparkle':
            return <Sparkle key={fx.id} fx={fx} onDone={done} />;
          case 'slash':
            return <Slash key={fx.id} fx={fx} onDone={done} />;
        }
      })}
    </>
  );
}

export function FloatNums({ list }: { list: FloatNum[] }) {
  return (
    <>
      {list.map((f) => (
        <Html key={f.id} position={f.at} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <div className={`b3d-num b3d-num-${f.kind}`}>{f.text}</div>
        </Html>
      ))}
    </>
  );
}
