import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { ActorHandle, Flasher, Motion } from './actor';

interface BaseProps {
  position: [number, number, number];
  yaw: number;
}

/** 程式動作：攻擊時往前撲、受擊時抖動、倒下時縮小沉下去 */
function useProceduralActor(
  group: React.RefObject<THREE.Group | null>,
  body: React.RefObject<THREE.Group | null>,
  home: THREE.Vector3,
  yaw: number,
  height: number,
  radius: number,
) {
  const motion = useMemo(() => new Motion(() => group.current), []);
  const flasher = useMemo(() => new Flasher(), []);
  const anim = useRef<{ name: string; t: number; len: number }>({ name: 'idle', t: 0, len: 1 });
  const dead = useRef(false);
  const clock = useRef(0);

  const lens: Record<string, number> = { attack: 0.7, tech: 1.1, hit: 0.4, death: 1.2, idle: 1 };
  const handle: ActorHandle = {
    get root() {
      return group.current!;
    },
    home,
    height,
    radius,
    play: (name, opts = {}) => {
      const key = /death/i.test(name) ? 'death' : /hit/i.test(name) ? 'hit' : /tech|spell|long/i.test(name) ? 'tech' : /attack|chop|shoot|bite/i.test(name) ? 'attack' : 'idle';
      const len = (lens[key] ?? 0.7) / (opts.speed ?? 1);
      anim.current = { name: key, t: 0, len };
      return len;
    },
    idle: () => {
      if (!dead.current) anim.current = { name: 'idle', t: 0, len: 1 };
    },
    moveTo: (p, sec) => {
      motion.faceTo(p);
      return motion.moveTo(p, sec);
    },
    faceTo: (p) => motion.faceTo(p),
    faceHome: () => motion.setYaw(yaw),
    flash: (c) => flasher.flash(c),
    setDead: (d) => {
      dead.current = d;
      anim.current = d ? { name: 'death', t: 0, len: 1.2 } : { name: 'idle', t: 0, len: 1 };
    },
    isDead: () => dead.current,
  };

  /** 每格更新：回傳 0~1 的動作進度與名稱，讓各怪物自己決定怎麼動 */
  const step = (dt: number) => {
    clock.current += dt;
    motion.update(dt);
    flasher.update(dt);
    const a = anim.current;
    a.t += dt;
    const k = Math.min(1, a.t / a.len);
    const b = body.current;
    if (b) {
      b.position.set(0, 0, 0);
      b.rotation.set(0, 0, 0);
      let s = 1;
      if (a.name === 'attack' || a.name === 'tech') {
        const lunge = Math.sin(k * Math.PI);
        b.position.z = lunge * (a.name === 'tech' ? 0.2 : 0.6);
        s = 1 + lunge * (a.name === 'tech' ? 0.18 : 0.08);
      } else if (a.name === 'hit') {
        b.position.x = Math.sin(a.t * 60) * 0.08 * (1 - k);
        b.position.z = -Math.sin(k * Math.PI) * 0.25;
      } else if (a.name === 'death') {
        s = Math.max(0.001, 1 - k);
        b.position.y = -k * height * 0.4;
        b.rotation.z = k * 0.6;
      }
      b.scale.setScalar(s);
      if (k >= 1 && a.name !== 'death' && a.name !== 'idle') anim.current = { name: 'idle', t: 0, len: 1 };
    }
    return { name: anim.current.name, k, time: clock.current };
  };

  return { handle, step, flasher, dead };
}

/* ------------------------------ 恐龍（作者自己的模型） ------------------------------ */

export const Dino = forwardRef<ActorHandle, BaseProps & { model: string; length: number; lava?: boolean }>(function Dino(
  { model, length, lava, position, yaw },
  ref,
) {
  const gltf = useGLTF(model, false, true);
  const group = useRef<THREE.Group>(null);
  const home = useMemo(() => new THREE.Vector3(), []);
  home.set(position[0], position[1], position[2]);
  const { object, scale, offsetY, height } = useMemo(() => {
    const obj = gltf.scene.clone(true);
    obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.frustumCulled = false;
      const mat = (m.material as THREE.MeshStandardMaterial).clone();
      if (lava) {
        // 熔岩霸龍：保留真實暴龍的外型與花紋，背脊與皮膚裂縫透出岩漿的光
        if (/Ridge/i.test(mat.name)) {
          mat.emissive = new THREE.Color('#ff4a12');
          mat.emissiveIntensity = 1.4;
        } else if (/Skin/i.test(mat.name)) {
          mat.color.lerp(new THREE.Color('#3a1208'), 0.35);
          mat.emissive = new THREE.Color('#5a1500');
          mat.emissiveIntensity = 0.35;
        } else if (/Eye/i.test(mat.name)) {
          mat.emissive = new THREE.Color('#ffb000');
          mat.emissiveIntensity = 1.2;
        }
      }
      m.material = mat;
    });
    const box = new THREE.Box3().setFromObject(obj);
    const size = box.getSize(new THREE.Vector3());
    const s = length / Math.max(size.x, size.z);
    return { object: obj, scale: s, offsetY: -box.min.y * s, height: size.y * s };
  }, [gltf.scene, length, lava]);

  const body = useRef<THREE.Group>(null);
  const { handle, step, flasher } = useProceduralActor(group, body, home, yaw, height, length * 0.42);
  const mixer = useMemo(() => new THREE.AnimationMixer(object), [object]);
  const clips = gltf.animations;
  const current = useRef<THREE.AnimationAction | null>(null);
  const playClip = (name: string, speed = 1, once = false) => {
    const c = clips.find((x) => x.name === name) || clips[0];
    if (!c) return;
    const a = mixer.clipAction(c);
    a.reset();
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
    a.clampWhenFinished = once;
    a.setEffectiveTimeScale(speed);
    if (current.current && current.current !== a) a.crossFadeFrom(current.current, 0.15, false);
    a.play();
    current.current = a;
  };

  useEffect(() => {
    flasher.collect(object);
    playClip('idle');
    group.current?.rotation.set(0, yaw, 0);
    return () => {
      mixer.stopAllAction();
    };
  }, [object]);

  useImperativeHandle(ref, () => ({
    ...handle,
    get root() {
      return group.current!;
    },
    play: (name, opts) => {
      const len = handle.play(name, opts);
      if (/attack|bite|chop|tech|spell/i.test(name)) playClip('eating', 2.2, true);
      else if (/run|walk/i.test(name)) playClip('walking', 2);
      else if (!/death|hit/i.test(name)) playClip('idle');
      if (!/death/i.test(name)) window.setTimeout(() => !handle.isDead() && playClip('idle'), len * 1000);
      return len;
    },
    moveTo: (p, sec) => {
      playClip('walking', 2.4);
      return handle.moveTo(p, sec).then(() => playClip('idle'));
    },
    setDead: (d) => {
      handle.setDead(d);
      if (d) current.current?.stop();
    },
  }));

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    mixer.update(d);
    const s = step(d);
    // 熔岩霸龍背脊的岩漿光會呼吸
    if (lava) {
      object.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (m && /Ridge/i.test(m.name)) m.emissiveIntensity = 1.1 + Math.sin(s.time * 3) * 0.4;
      });
    }
  });

  return (
    <group ref={group} position={position}>
      <group ref={body}>
        <primitive object={object} scale={scale} position-y={offsetY} />
      </group>
      <mesh rotation-x={-Math.PI / 2} position-y={0.02} scale={[length * 0.22, length * 0.5, 1]}>
        <circleGeometry args={[1, 28]} />
        <meshBasicMaterial color="#000" transparent opacity={0.35} depthWrite={false} />
      </mesh>
    </group>
  );
});

/* ------------------------------ 程式做的怪物 ------------------------------ */

function std(color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1, ...extra });
}

/** 異次元裂縫浮游怪：發光的紫色球體加上會擺動的觸手 */
export const VoidOrb = forwardRef<ActorHandle, BaseProps & { color: string; size: number }>(function VoidOrb(
  { color, size, position, yaw },
  ref,
) {
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const tentacles = useRef<THREE.Group>(null);
  const home = useMemo(() => new THREE.Vector3(), []);
  home.set(position[0], position[1], position[2]);
  const { handle, step, flasher } = useProceduralActor(group, body, home, yaw, 2.2 * size, 0.8 * size);
  useImperativeHandle(ref, () => handle);
  useEffect(() => {
    if (body.current) flasher.collect(body.current);
    group.current?.rotation.set(0, yaw, 0);
  }, []);
  const mats = useMemo(
    () => ({
      core: std('#2a1050', { emissive: new THREE.Color(color), emissiveIntensity: 0.6, roughness: 0.2 }),
      eye: std('#fff6c8', { emissive: new THREE.Color('#ffe066'), emissiveIntensity: 1.5 }),
      tent: std('#3b1d6e', { emissive: new THREE.Color(color), emissiveIntensity: 0.25 }),
    }),
    [color],
  );
  useFrame((_, dt) => {
    const s = step(Math.min(dt, 0.05));
    if (body.current && s.name !== 'death') body.current.position.y += Math.sin(s.time * 2) * 0.12;
    tentacles.current?.children.forEach((c, i) => {
      c.rotation.x = 0.5 + Math.sin(s.time * 3 + i) * 0.35 + (s.name === 'attack' ? 0.6 : 0);
    });
  });
  return (
    <group ref={group} position={position}>
      <group ref={body}>
        <group position-y={1.4 * size}>
          <mesh material={mats.core}>
            <icosahedronGeometry args={[0.65 * size, 2]} />
          </mesh>
          <mesh material={mats.eye} position={[0, 0.05, 0.55 * size]}>
            <sphereGeometry args={[0.18 * size, 16, 16]} />
          </mesh>
          <group ref={tentacles}>
            {Array.from({ length: 6 }, (_, i) => (
              <group key={i} rotation-y={(i / 6) * Math.PI * 2}>
                <mesh material={mats.tent} position={[0, -0.6 * size, 0.35 * size]} rotation-x={0.3}>
                  <coneGeometry args={[0.1 * size, 1.1 * size, 8]} />
                </mesh>
              </group>
            ))}
          </group>
        </group>
      </group>
      <Shadow r={0.7 * size} />
    </group>
  );
});

/** 輻射酸蝕巨蛛：八隻腳會交錯擺動 */
export const Spider = forwardRef<ActorHandle, BaseProps & { color: string; size: number }>(function Spider(
  { color, size, position, yaw },
  ref,
) {
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const legs = useRef<THREE.Group>(null);
  const home = useMemo(() => new THREE.Vector3(), []);
  home.set(position[0], position[1], position[2]);
  const { handle, step, flasher } = useProceduralActor(group, body, home, yaw, 1.3 * size, 1.1 * size);
  useImperativeHandle(ref, () => handle);
  useEffect(() => {
    if (body.current) flasher.collect(body.current);
    group.current?.rotation.set(0, yaw, 0);
  }, []);
  const mats = useMemo(
    () => ({
      shell: std('#56683f', { roughness: 0.35, metalness: 0.2 }),
      glow: std('#1a2a10', { emissive: new THREE.Color(color), emissiveIntensity: 0.9 }),
      leg: std('#3a4630'),
      eye: std('#ff4040', { emissive: new THREE.Color('#ff2a2a'), emissiveIntensity: 1.6 }),
    }),
    [color],
  );
  useFrame((_, dt) => {
    const s = step(Math.min(dt, 0.05));
    legs.current?.children.forEach((c, i) => {
      c.rotation.z = (i % 2 ? 1 : -1) * (0.15 + Math.sin(s.time * (s.name === 'attack' ? 14 : 4) + i) * 0.12);
    });
  });
  return (
    <group ref={group} position={position}>
      <group ref={body} scale={size}>
        <mesh material={mats.shell} position={[0, 0.75, -0.45]} scale={[1, 0.8, 1.25]}>
          <sphereGeometry args={[0.55, 20, 16]} />
        </mesh>
        <mesh material={mats.glow} position={[0, 0.95, -0.55]} scale={[0.5, 0.25, 0.7]}>
          <sphereGeometry args={[0.55, 16, 12]} />
        </mesh>
        <mesh material={mats.shell} position={[0, 0.7, 0.3]}>
          <sphereGeometry args={[0.34, 16, 14]} />
        </mesh>
        {[-0.12, 0.12].map((x) => (
          <mesh key={x} material={mats.eye} position={[x, 0.8, 0.6]}>
            <sphereGeometry args={[0.06, 10, 10]} />
          </mesh>
        ))}
        <group ref={legs}>
          {Array.from({ length: 8 }, (_, i) => {
            const side = i < 4 ? -1 : 1;
            const row = i % 4;
            return (
              <group key={i} position={[side * 0.25, 0.7, 0.25 - row * 0.22]} rotation-y={side * (0.3 + row * 0.35) * -1 + (side > 0 ? 0 : Math.PI)}>
                <mesh material={mats.leg} position={[0.45, 0.12, 0]} rotation-z={0.5}>
                  <cylinderGeometry args={[0.04, 0.05, 0.75, 6]} />
                </mesh>
                <mesh material={mats.leg} position={[0.85, -0.3, 0]} rotation-z={-0.35}>
                  <cylinderGeometry args={[0.035, 0.02, 0.85, 6]} />
                </mesh>
              </group>
            );
          })}
        </group>
      </group>
      <Shadow r={1.1 * size} />
    </group>
  );
});

/** 生化工廠守衛核心：底座、旋轉護環、紅色主眼與兩門砲 */
export const MechCore = forwardRef<ActorHandle, BaseProps & { size: number }>(function MechCore({ size, position, yaw }, ref) {
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const ring1 = useRef<THREE.Mesh>(null);
  const ring2 = useRef<THREE.Mesh>(null);
  const eye = useRef<THREE.MeshStandardMaterial>(null);
  const home = useMemo(() => new THREE.Vector3(), []);
  home.set(position[0], position[1], position[2]);
  const { handle, step, flasher } = useProceduralActor(group, body, home, yaw, 3 * size, 1.2 * size);
  useImperativeHandle(ref, () => handle);
  useEffect(() => {
    if (body.current) flasher.collect(body.current);
    group.current?.rotation.set(0, yaw, 0);
  }, []);
  const mats = useMemo(
    () => ({
      steel: std('#8a96a4', { metalness: 0.55, roughness: 0.35 }),
      dark: std('#4a525c', { metalness: 0.5, roughness: 0.45 }),
      ring: std('#c7a24a', { metalness: 0.8, roughness: 0.3, emissive: new THREE.Color('#5a3a00'), emissiveIntensity: 0.4 }),
    }),
    [],
  );
  useFrame((_, dt) => {
    const s = step(Math.min(dt, 0.05));
    if (ring1.current) ring1.current.rotation.z += dt * (s.name === 'tech' ? 4 : 0.8);
    if (ring2.current) ring2.current.rotation.x += dt * (s.name === 'tech' ? 3 : 0.6);
    if (eye.current) eye.current.emissiveIntensity = 1.4 + Math.sin(s.time * 5) * 0.5 + (s.name === 'attack' || s.name === 'tech' ? 2 : 0);
  });
  return (
    <group ref={group} position={position}>
      <group ref={body} scale={size}>
        <mesh material={mats.dark} position-y={0.25}>
          <cylinderGeometry args={[0.95, 1.1, 0.5, 8]} />
        </mesh>
        <mesh material={mats.steel} position-y={1.25}>
          <cylinderGeometry args={[0.45, 0.65, 1.5, 8]} />
        </mesh>
        <mesh material={mats.steel} position-y={2.15}>
          <sphereGeometry args={[0.55, 20, 16]} />
        </mesh>
        <mesh position={[0, 2.15, 0.48]}>
          <sphereGeometry args={[0.2, 16, 16]} />
          <meshStandardMaterial ref={eye} color="#ff3030" emissive="#ff1a1a" emissiveIntensity={1.5} />
        </mesh>
        <mesh ref={ring1} material={mats.ring} position-y={2.15}>
          <torusGeometry args={[0.85, 0.05, 8, 40]} />
        </mesh>
        <mesh ref={ring2} material={mats.ring} position-y={2.15} rotation-y={Math.PI / 2}>
          <torusGeometry args={[1.0, 0.04, 8, 40]} />
        </mesh>
        {[-1, 1].map((x) => (
          <group key={x} position={[x * 0.75, 1.5, 0.1]}>
            <mesh material={mats.dark}>
              <boxGeometry args={[0.35, 0.35, 0.5]} />
            </mesh>
            <mesh material={mats.steel} position-z={0.45} rotation-x={Math.PI / 2}>
              <cylinderGeometry args={[0.07, 0.09, 0.6, 10]} />
            </mesh>
          </group>
        ))}
      </group>
      <Shadow r={1.2 * size} />
    </group>
  );
});

/** 噬時虛核：吞噬光線的黑色核心，周圍有旋轉的星環與碎片 */
export const OmegaCore = forwardRef<ActorHandle, BaseProps & { size: number }>(function OmegaCore({ size, position, yaw }, ref) {
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const shards = useRef<THREE.Group>(null);
  const rings = useRef<THREE.Group>(null);
  const halo = useRef<THREE.MeshBasicMaterial>(null);
  const home = useMemo(() => new THREE.Vector3(), []);
  home.set(position[0], position[1], position[2]);
  const { handle, step, flasher } = useProceduralActor(group, body, home, yaw, 3.4 * size, 1.1 * size);
  useImperativeHandle(ref, () => handle);
  useEffect(() => {
    if (body.current) flasher.collect(body.current);
    group.current?.rotation.set(0, yaw, 0);
  }, []);
  const mats = useMemo(
    () => ({
      core: std('#050208', { roughness: 0.15, metalness: 0.6, emissive: new THREE.Color('#2a0a4a'), emissiveIntensity: 0.5 }),
      ring: std('#c9b6ff', { emissive: new THREE.Color('#8a5cff'), emissiveIntensity: 1.2, transparent: true, opacity: 0.85 }),
      shard: std('#d8c8ff', { emissive: new THREE.Color('#ff9de2'), emissiveIntensity: 0.9 }),
    }),
    [],
  );
  useFrame((_, dt) => {
    const s = step(Math.min(dt, 0.05));
    if (body.current && s.name !== 'death') body.current.position.y += Math.sin(s.time * 1.4) * 0.15;
    if (rings.current) {
      rings.current.children[0].rotation.z += dt * 0.7;
      rings.current.children[1].rotation.x += dt * 0.5;
      rings.current.children[2].rotation.y += dt * 0.9;
    }
    if (shards.current) shards.current.rotation.y += dt * (s.name === 'tech' ? 3 : 0.5);
    if (halo.current) halo.current.opacity = 0.35 + Math.sin(s.time * 2.5) * 0.12 + (s.name === 'tech' ? 0.3 : 0);
  });
  return (
    <group ref={group} position={position}>
      <group ref={body} scale={size}>
        <group position-y={1.9}>
          <mesh material={mats.core}>
            <sphereGeometry args={[0.75, 32, 24]} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.95, 32, 24]} />
            <meshBasicMaterial ref={halo} color="#7b3cff" transparent opacity={0.35} side={THREE.BackSide} depthWrite={false} />
          </mesh>
          <group ref={rings}>
            <mesh material={mats.ring} rotation-x={1.2}>
              <torusGeometry args={[1.25, 0.03, 8, 64]} />
            </mesh>
            <mesh material={mats.ring} rotation-y={0.8}>
              <torusGeometry args={[1.45, 0.025, 8, 64]} />
            </mesh>
            <mesh material={mats.ring} rotation-z={0.5}>
              <torusGeometry args={[1.65, 0.02, 8, 64]} />
            </mesh>
          </group>
          <group ref={shards}>
            {Array.from({ length: 9 }, (_, i) => {
              const a = (i / 9) * Math.PI * 2;
              return (
                <mesh key={i} material={mats.shard} position={[Math.cos(a) * 2, Math.sin(i * 1.7) * 0.6, Math.sin(a) * 2]} rotation={[i, i * 2, 0]}>
                  <octahedronGeometry args={[0.13 + (i % 3) * 0.05, 0]} />
                </mesh>
              );
            })}
          </group>
        </group>
      </group>
      <Shadow r={1.2 * size} />
    </group>
  );
});

function Shadow({ r }: { r: number }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={0.02}>
      <circleGeometry args={[r, 28]} />
      <meshBasicMaterial color="#000" transparent opacity={0.35} depthWrite={false} />
    </mesh>
  );
}
