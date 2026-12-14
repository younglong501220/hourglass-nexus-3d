import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Stars, useGLTF } from '@react-three/drei';
import type { EraId } from '../types/game';
import { MODEL_URL } from './assets';

// 樹木模型先下載，穿越時代時不用等
useGLTF.preload(MODEL_URL.palm, false, true);
useGLTF.preload(MODEL_URL.cycad, false, true);

/** 用畫布畫出地面花紋（石板、鵝卵石、鐵板），不用另外下載圖檔 */
function useGroundTexture(kind: 'tiles' | 'cobble' | 'plates' | 'dirt' | 'sand', base: string, line: string) {
  return useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    const rnd = (a: number) => Math.random() * a;
    if (kind === 'tiles' || kind === 'plates') {
      const n = kind === 'tiles' ? 4 : 3;
      const s = 256 / n;
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          g.fillStyle = `rgba(${kind === 'plates' ? '120,90,60' : '255,255,255'},${0.03 + rnd(0.07)})`;
          g.fillRect(x * s + 2, y * s + 2, s - 4, s - 4);
          if (kind === 'plates') {
            g.fillStyle = line;
            [[6, 6], [s - 10, 6], [6, s - 10], [s - 10, s - 10]].forEach(([a, b]) => g.fillRect(x * s + a, y * s + b, 4, 4));
          }
        }
      g.strokeStyle = line;
      g.lineWidth = 3;
      for (let i = 0; i <= n; i++) {
        g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, 256); g.stroke();
        g.beginPath(); g.moveTo(0, i * s); g.lineTo(256, i * s); g.stroke();
      }
    } else if (kind === 'cobble') {
      for (let i = 0; i < 110; i++) {
        g.fillStyle = `rgba(${200 + rnd(55)},${170 + rnd(50)},${130 + rnd(40)},${0.18 + rnd(0.2)})`;
        g.strokeStyle = line;
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(rnd(256), rnd(256), 9 + rnd(9), 7 + rnd(7), rnd(3), 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
    } else {
      for (let i = 0; i < 900; i++) {
        g.fillStyle = `rgba(${kind === 'sand' ? '255,240,200' : '0,0,0'},${rnd(0.12)})`;
        g.fillRect(rnd(256), rnd(256), 2 + rnd(4), 2 + rnd(4));
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(7, 7);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [kind, base, line]);
}

function Ground({ tex, radius = 16, color = '#ffffff' }: { tex: THREE.Texture; radius?: number; color?: string }) {
  return (
    <mesh rotation-x={-Math.PI / 2} receiveShadow>
      <circleGeometry args={[radius, 64]} />
      <meshStandardMaterial map={tex} color={color} roughness={0.95} />
    </mesh>
  );
}

function Tree({ url, position, scale = 1, rot = 0 }: { url: string; position: [number, number, number]; scale?: number; rot?: number }) {
  const { scene } = useGLTF(url, false, true);
  const obj = useMemo(() => scene.clone(true), [scene]);
  return <primitive object={obj} position={position} scale={scale * 1.6} rotation-y={rot} />;
}

/* -------- 1. 原始時代：火山、岩漿裂縫、蘇鐵與棕櫚 -------- */
function Prehistoric() {
  const tex = useGroundTexture('dirt', '#5b3d26', '#000');
  const lava = useRef<THREE.MeshStandardMaterial>(null);
  const smoke = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (lava.current) lava.current.emissiveIntensity = 1.6 + Math.sin(t * 2.2) * 0.5;
    smoke.current?.children.forEach((c, i) => {
      const k = ((t * 0.12 + i / 6) % 1);
      c.position.y = 9 + k * 6;
      c.scale.setScalar(1 + k * 2.5);
      ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.35 * (1 - k);
    });
  });
  return (
    <>
      <color attach="background" args={['#d97a4e']} />
      <fog attach="fog" args={['#c86c47', 14, 38]} />
      <hemisphereLight args={['#ffd2a0', '#4a2a1a', 1.1]} />
      <directionalLight position={[-6, 9, 6]} intensity={1.6} color="#ffdcb0" />
      <Ground tex={tex} />
      {/* 岩漿裂縫：一段段折線 */}
      {[[-1.2, -3.4, 0.3], [3.8, 2.6, -0.6], [-5.6, 1.2, 1.1], [5.8, -2.6, 0.2], [0.8, 4.2, 2.4]].map(([x, z, r], i) => (
        <group key={i} position={[x, 0.012, z]} rotation-y={r}>
          {[[0, 0, 0.5, 1], [0.95, 0.18, -0.4, 0.8], [1.75, -0.05, 0.7, 0.6], [-0.85, -0.2, -0.6, 0.7]].map(([sx, sz, sr, len], j) => (
            <mesh key={j} position={[sx, 0, sz]} rotation={[-Math.PI / 2, 0, sr]}>
              <planeGeometry args={[len, 0.12 + (j % 2) * 0.06]} />
              <meshStandardMaterial ref={i === 0 && j === 0 ? lava : undefined} color="#ff5a1a" emissive="#ff4a00" emissiveIntensity={1.8} />
            </mesh>
          ))}
        </group>
      ))}
      {/* 遠方火山 */}
      <group position={[3, 0, -20]}>
        <mesh position-y={4.5}>
          <coneGeometry args={[9, 9, 9]} />
          <meshStandardMaterial color="#3b2a24" roughness={1} flatShading />
        </mesh>
        <mesh position-y={8.8}>
          <cylinderGeometry args={[1.6, 1.6, 0.3, 12]} />
          <meshStandardMaterial color="#ff6a1a" emissive="#ff4400" emissiveIntensity={2} />
        </mesh>
        <group ref={smoke}>
          {Array.from({ length: 6 }, (_, i) => (
            <mesh key={i} position={[Math.sin(i) * 0.8, 9, Math.cos(i) * 0.5]}>
              <sphereGeometry args={[1.2, 10, 8]} />
              <meshBasicMaterial color="#5a4a44" transparent opacity={0.3} depthWrite={false} />
            </mesh>
          ))}
        </group>
      </group>
      {/* 岩石 */}
      {[[-7, -5, 1.2], [8, -6, 1.6], [-9, 2, 0.9], [9.5, 3, 1.1], [-4, -9, 2]].map(([x, z, s], i) => (
        <mesh key={i} position={[x, s * 0.4, z]} scale={s} rotation-y={i}>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#4a3a32" roughness={1} flatShading />
        </mesh>
      ))}
      <Tree url={MODEL_URL.palm} position={[-8.5, 0, -6]} scale={1.4} />
      <Tree url={MODEL_URL.palm} position={[9, 0, -8]} scale={1.6} rot={1} />
      <Tree url={MODEL_URL.cycad} position={[-6, 0, -10]} scale={1.3} rot={2} />
      <Tree url={MODEL_URL.cycad} position={[7, 0, -3.5]} scale={1.1} />
      <Tree url={MODEL_URL.palm} position={[-10, 0, 3]} scale={1.2} rot={3} />
    </>
  );
}

/* -------- 2. 中世紀王國：大教堂石柱、彩繪玻璃、紅色旗幟 -------- */
function Medieval() {
  const tex = useGroundTexture('tiles', '#8a8276', '#5c564e');
  const glass = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    if (glass.current) glass.current.emissiveIntensity = 1 + Math.sin(clock.elapsedTime * 0.8) * 0.15;
  });
  const glassTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const g = c.getContext('2d')!;
    const cols = ['#3b6fe0', '#e04a4a', '#f0c040', '#4ac07a', '#9b5ce0'];
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 8; x++) {
        g.fillStyle = cols[(x * 3 + y * 7) % cols.length];
        g.fillRect(x * 16, y * 16, 15, 15);
      }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  return (
    <>
      <color attach="background" args={['#2b2f45']} />
      <fog attach="fog" args={['#2b2f45', 14, 34]} />
      <hemisphereLight args={['#c8d4ff', '#3a3028', 0.9]} />
      <directionalLight position={[4, 10, 5]} intensity={1.3} color="#fff0d8" />
      <Ground tex={tex} />
      {/* 石柱 */}
      {[-9, -5.5, -2, 1.5, 5, 8.5].map((x) => (
        <group key={x} position={[x, 0, -7]}>
          <mesh position-y={4}>
            <cylinderGeometry args={[0.55, 0.65, 8, 12]} />
            <meshStandardMaterial color="#b8b0a2" roughness={0.9} />
          </mesh>
          <mesh position-y={0.3}>
            <boxGeometry args={[1.6, 0.6, 1.6]} />
            <meshStandardMaterial color="#9e968a" />
          </mesh>
          <mesh position={[0, 5.2, 0.62]}>
            <planeGeometry args={[0.9, 2.6]} />
            <meshStandardMaterial color="#9a1f2a" side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
      {/* 彩繪玻璃窗 */}
      <mesh position={[0, 6, -11]}>
        <planeGeometry args={[4, 7]} />
        <meshStandardMaterial ref={glass} map={glassTex} emissive="#ffffff" emissiveMap={glassTex} emissiveIntensity={1} />
      </mesh>
      <mesh position={[0, 6, -11.05]}>
        <planeGeometry args={[30, 16]} />
        <meshStandardMaterial color="#5a5448" />
      </mesh>
      <pointLight position={[0, 5, -8]} color="#c9a0ff" intensity={6} distance={16} />
      {/* 燭台 */}
      {[-7, 7].map((x) => (
        <group key={x} position={[x, 0, -2]}>
          <mesh position-y={0.8}>
            <cylinderGeometry args={[0.08, 0.2, 1.6, 8]} />
            <meshStandardMaterial color="#6a5a3a" metalness={0.6} />
          </mesh>
          <mesh position-y={1.72}>
            <sphereGeometry args={[0.12, 10, 10]} />
            <meshBasicMaterial color="#ffd080" />
          </mesh>
          <pointLight position-y={1.8} color="#ffb060" intensity={3} distance={6} />
        </group>
      ))}
    </>
  );
}

/* -------- 3. 百年蒸汽祭：鵝卵石廣場、彩旗、串燈、鐘塔 -------- */
function Festival() {
  const tex = useGroundTexture('cobble', '#9c8468', '#6a5440');
  const gear = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (gear.current) gear.current.rotation.z += dt * 0.4;
  });
  const flags = useMemo(() => {
    const cols = ['#e04a4a', '#f0c040', '#3b8fe0', '#4ac07a', '#e07a3b'];
    const list: { p: [number, number, number]; c: string }[] = [];
    for (let i = 0; i < 18; i++) {
      const x = -9 + i;
      const y = 4.6 - Math.sin((i / 17) * Math.PI) * 0.9;
      list.push({ p: [x, y, -4.5], c: cols[i % cols.length] });
    }
    return list;
  }, []);
  return (
    <>
      <color attach="background" args={['#f2b880']} />
      <fog attach="fog" args={['#eeb07a', 16, 40]} />
      <hemisphereLight args={['#ffe6c0', '#6a5040', 1.1]} />
      <directionalLight position={[-5, 10, 6]} intensity={1.7} color="#ffe2b8" />
      <Ground tex={tex} />
      {/* 彩旗 */}
      {flags.map((f, i) => (
        <mesh key={i} position={f.p} rotation-z={Math.PI}>
          <coneGeometry args={[0.28, 0.6, 3]} />
          <meshStandardMaterial color={f.c} />
        </mesh>
      ))}
      {/* 串燈 */}
      {Array.from({ length: 14 }, (_, i) => {
        const x = -8 + i * 1.25;
        const y = 5.6 - Math.sin((i / 13) * Math.PI) * 1.1;
        return (
          <mesh key={i} position={[x, y, -6]}>
            <sphereGeometry args={[0.11, 8, 8]} />
            <meshBasicMaterial color="#ffe08a" />
          </mesh>
        );
      })}
      {/* 攤位 */}
      {[[-8, -6, '#e04a4a'], [7.5, -6.5, '#3b8fe0'], [-10, -1, '#4ac07a']].map(([x, z, c], i) => (
        <group key={i} position={[x as number, 0, z as number]} rotation-y={i === 2 ? 0.8 : 0}>
          <mesh position-y={0.6}>
            <boxGeometry args={[2.4, 1.2, 1.4]} />
            <meshStandardMaterial color="#8a6a48" />
          </mesh>
          <mesh position-y={1.9} rotation-z={0}>
            <boxGeometry args={[2.8, 0.15, 1.8]} />
            <meshStandardMaterial color={c as string} />
          </mesh>
          {[-1.2, 1.2].map((px) => (
            <mesh key={px} position={[px, 1.25, 0.8]}>
              <cylinderGeometry args={[0.05, 0.05, 1.3, 6]} />
              <meshStandardMaterial color="#5a4030" />
            </mesh>
          ))}
        </group>
      ))}
      {/* 鐘塔與齒輪 */}
      <group position={[2, 0, -14]}>
        <mesh position-y={5}>
          <boxGeometry args={[3, 10, 3]} />
          <meshStandardMaterial color="#a07a5a" />
        </mesh>
        <mesh position-y={10.8}>
          <coneGeometry args={[2.4, 2.4, 4]} />
          <meshStandardMaterial color="#5a6a8a" />
        </mesh>
        <mesh position={[0, 7.5, 1.52]}>
          <circleGeometry args={[1.1, 32]} />
          <meshStandardMaterial color="#f8efd8" />
        </mesh>
        <mesh ref={gear} position={[0, 7.5, 1.56]}>
          <torusGeometry args={[0.9, 0.08, 6, 12]} />
          <meshStandardMaterial color="#c89a4a" metalness={0.7} roughness={0.3} />
        </mesh>
      </group>
    </>
  );
}

/* -------- 4. 機械廢土／穹頂綠洲：鏽鐵地板、斷柱、遠方穹頂與雨 -------- */
function Wasteland({ oasis = false }: { oasis?: boolean }) {
  // oasis：三萬年前種下的世界樹讓廢土變成綠洲（雨停、地面長草、四周長出棕櫚）
  const tex = useGroundTexture(oasis ? 'dirt' : 'plates', oasis ? '#6a8a4a' : '#5a5650', '#3a3632');
  const rain = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const n = 500;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 30;
      arr[i * 3 + 1] = Math.random() * 14;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 24 - 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return g;
  }, []);
  useFrame((_, dt) => {
    const arr = geo.attributes.position.array as Float32Array;
    for (let i = 1; i < arr.length; i += 3) {
      arr[i] -= dt * 12;
      if (arr[i] < 0) arr[i] += 14;
    }
    geo.attributes.position.needsUpdate = true;
  });
  return (
    <>
      <color attach="background" args={[oasis ? '#9ccbb8' : '#6d7a76']} />
      <fog attach="fog" args={[oasis ? '#9ccbb8' : '#6d7a76', 14, 38]} />
      <hemisphereLight args={[oasis ? '#f0fff0' : '#d8f0e8', '#4a4640', 1.6]} />
      <directionalLight position={[5, 10, 6]} intensity={2} color={oasis ? '#fff6dc' : '#eafff4'} />
      <Ground tex={tex} color={oasis ? '#d8f0c0' : '#b8b2a8'} />
      {!oasis && (
        <points ref={rain} geometry={geo}>
          <pointsMaterial color="#bfe6ff" size={0.06} transparent opacity={0.6} depthWrite={false} />
        </points>
      )}
      {oasis && (
        <>
          <Tree url={MODEL_URL.palm} position={[-9, 0, -4]} scale={1.4} />
          <Tree url={MODEL_URL.palm} position={[9.5, 0, -1]} scale={1.5} rot={1} />
          <Tree url={MODEL_URL.cycad} position={[-3, 0, -9]} scale={1.3} rot={2} />
          <Tree url={MODEL_URL.cycad} position={[9, 0, 4]} scale={1.1} />
          <Tree url={MODEL_URL.palm} position={[-10, 0, 4]} scale={1.2} rot={3} />
        </>
      )}
      {/* 斷掉的柱子與管線 */}
      {[[-8, -6, 3.2, 0.2], [8.5, -5, 2.2, -0.3], [-10, 1, 1.6, 0.6], [6, -9, 4.5, 0]].map(([x, z, h, tilt], i) => (
        <mesh key={i} position={[x, h / 2, z]} rotation-z={tilt}>
          <boxGeometry args={[1, h, 1]} />
          <meshStandardMaterial color="#6e5a4a" metalness={0.5} roughness={0.7} />
        </mesh>
      ))}
      <mesh position={[-3, 0.5, -8]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.45, 0.45, 6, 12]} />
        <meshStandardMaterial color="#7a4a32" metalness={0.6} roughness={0.6} />
      </mesh>
      {/* 遠方的穹頂綠洲 */}
      <group position={[4, 0, -22]}>
        <mesh>
          <sphereGeometry args={[8, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#9ff0c8" transparent opacity={oasis ? 0.32 : 0.22} emissive="#3aff9a" emissiveIntensity={oasis ? 0.6 : 0.25} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
        <mesh position-y={2.5}>
          <coneGeometry args={[4, 5, 10]} />
          <meshStandardMaterial color="#2f8a4a" />
        </mesh>
      </group>
    </>
  );
}

/* -------- 5. 時砂之庭：星空、浮空沙台、巨大沙漏、星燈 -------- */
function EndOfTime() {
  const tex = useGroundTexture('sand', '#c9ae86', '#000');
  const sand = useRef<THREE.Points>(null);
  const lamp = useRef<THREE.PointLight>(null);
  const geo = useMemo(() => {
    const n = 200;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 24;
      arr[i * 3 + 1] = Math.random() * 8;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 18 - 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return g;
  }, []);
  useFrame(({ clock }, dt) => {
    const arr = geo.attributes.position.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i] += dt * 0.4;
      if (arr[i] > 12) arr[i] -= 24;
    }
    geo.attributes.position.needsUpdate = true;
    if (lamp.current) lamp.current.intensity = 5 + Math.sin(clock.elapsedTime * 1.5) * 1.2;
  });
  return (
    <>
      <color attach="background" args={['#0b0a1e']} />
      <fog attach="fog" args={['#0b0a1e', 18, 45]} />
      <Stars radius={60} depth={30} count={2500} factor={3} fade speed={0.6} />
      <hemisphereLight args={['#b9a8ff', '#3a2a40', 0.8]} />
      <directionalLight position={[-4, 10, 6]} intensity={1.2} color="#e8dcff" />
      {/* 浮空沙台 */}
      <mesh rotation-x={-Math.PI / 2}>
        <circleGeometry args={[10, 64]} />
        <meshStandardMaterial map={tex} color="#e8d2a8" roughness={1} />
      </mesh>
      <mesh position-y={-1.6}>
        <cylinderGeometry args={[10, 6, 3.2, 48, 1, true]} />
        <meshStandardMaterial color="#5a4630" roughness={1} side={THREE.DoubleSide} />
      </mesh>
      <points ref={sand} geometry={geo}>
        <pointsMaterial color="#ffe2a0" size={0.07} transparent opacity={0.8} depthWrite={false} />
      </points>
      {/* 巨大沙漏 */}
      <group position={[-1, 0, -14]}>
        {[0, 12].map((y) => (
          <mesh key={y} position-y={y}>
            <cylinderGeometry args={[4, 4, 0.6, 24]} />
            <meshStandardMaterial color="#8a6a3a" metalness={0.5} roughness={0.5} />
          </mesh>
        ))}
        {[[0, 3], [Math.PI, 9]].map(([r, y], i) => (
          <mesh key={i} position-y={y} rotation-x={r}>
            <coneGeometry args={[3.4, 6, 24, 1, true]} />
            <meshStandardMaterial color="#cfe8ff" transparent opacity={0.25} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
        ))}
        <mesh position-y={1.4}>
          <coneGeometry args={[3, 2.2, 24]} />
          <meshStandardMaterial color="#e8c98a" emissive="#6a4a1a" emissiveIntensity={0.3} />
        </mesh>
        {[-3.6, 3.6].map((x) => (
          <mesh key={x} position={[x, 6, 0]}>
            <cylinderGeometry args={[0.18, 0.18, 12, 10]} />
            <meshStandardMaterial color="#8a6a3a" metalness={0.5} />
          </mesh>
        ))}
      </group>
      {/* 星燈 */}
      <group position={[7, 0, -5]}>
        <mesh position-y={1.4}>
          <cylinderGeometry args={[0.07, 0.12, 2.8, 8]} />
          <meshStandardMaterial color="#6a5a8a" />
        </mesh>
        <mesh position-y={3}>
          <octahedronGeometry args={[0.35, 0]} />
          <meshBasicMaterial color="#fff2b0" />
        </mesh>
        <pointLight ref={lamp} position-y={3} color="#ffe6a0" intensity={5} distance={14} />
      </group>
    </>
  );
}

export function Arena({ era, oasis = false }: { era: EraId; oasis?: boolean }) {
  switch (era) {
    case 'BC_65M':
      return <Prehistoric />;
    case 'AD_600':
      return <Medieval />;
    case 'AD_2300':
      return <Wasteland oasis={oasis} />;
    case 'END_OF_TIME':
      return <EndOfTime />;
    default:
      return <Festival />;
  }
}
