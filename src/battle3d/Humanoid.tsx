import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ActorHandle, Flasher, Motion } from './actor';

interface Props {
  model: string;
  anims: string[];
  show?: string[];
  tint?: { match: string; color: string }[];
  metal?: boolean;
  height: number;
  position: [number, number, number];
  /** 預設面向的角度（弧度） */
  yaw: number;
  idleAnim?: string;
  /** 待機動作的起始時間錯開，免得大家動作一模一樣 */
  phase?: number;
  /** 半透明藍色全息投影（時空羅盤通訊用） */
  hologram?: boolean;
  children?: React.ReactNode;
}

/** KayKit 人形角色（夥伴與骷髏兵共用） */
export const Humanoid = forwardRef<ActorHandle, Props>(function Humanoid(
  { model, anims, show, tint, metal, height, position, yaw, idleAnim = 'Idle', phase = 0, hologram, children },
  ref,
) {
  const gltf = useGLTF(model, false, true);
  const animSets = anims.map((a) => useGLTF(a, false, true)); // eslint-disable-line react-hooks/rules-of-hooks
  const group = useRef<THREE.Group>(null);
  const home = useMemo(() => new THREE.Vector3(), []);
  home.set(position[0], position[1], position[2]); // 站位改變（例如手機轉向）時跟著更新

  const { object, scale } = useMemo(() => {
    const obj = SkeletonUtils.clone(gltf.scene) as THREE.Object3D;
    const tints = (tint || []).map((t) => ({ match: t.match, color: new THREE.Color(t.color) }));
    obj.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const names = [mesh.name, mesh.parent?.name || ''];
      if (show && !names.some((n) => show.includes(n))) {
        mesh.visible = false;
        return;
      }
      mesh.frustumCulled = false;
      const src = mesh.material as THREE.MeshStandardMaterial;
      const mat = src.clone();
      const hit = tints.find((t) => names.some((n) => n.includes(t.match)));
      if (hit) mat.color.multiply(hit.color);
      if (metal) {
        mat.metalness = 0.55;
        mat.roughness = 0.38;
      }
      if (hologram) {
        mat.transparent = true;
        mat.opacity = 0.55;
        mat.depthWrite = false;
        mat.color.lerp(new THREE.Color('#7fdcff'), 0.6);
        mat.emissive = new THREE.Color('#3ab8ff');
        mat.emissiveIntensity = 0.7;
      }
      mesh.material = mat;
    });
    // KayKit 角色原始高度約 2.4（含帽子），換算成想要的身高
    return { object: obj, scale: height / 2.35 };
  }, [gltf.scene, show?.join(','), JSON.stringify(tint), metal, height, hologram]);

  const clips = useMemo(() => animSets.flatMap((s) => s.animations), [animSets.map((s) => s.animations.length).join(',')]);
  const mixer = useMemo(() => new THREE.AnimationMixer(object), [object]);
  const current = useRef<THREE.AnimationAction | null>(null);
  const dead = useRef(false);
  const motion = useMemo(() => new Motion(() => group.current), []);
  const flasher = useMemo(() => new Flasher(), []);
  const backToIdle = useRef<number | null>(null);

  const clip = (name: string) => clips.find((c) => c.name === name);

  const play: ActorHandle['play'] = (name, opts = {}) => {
    const c = clip(name);
    if (!c) return 0;
    const action = mixer.clipAction(c);
    const fade = opts.fade ?? 0.15;
    action.reset();
    action.setEffectiveTimeScale(opts.speed ?? 1);
    action.setEffectiveWeight(1);
    if (opts.once || opts.hold) {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    } else {
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.clampWhenFinished = false;
    }
    if (current.current && current.current !== action) action.crossFadeFrom(current.current, fade, false);
    action.play();
    current.current = action;
    if (backToIdle.current) window.clearTimeout(backToIdle.current);
    backToIdle.current = null;
    const len = c.duration / (opts.speed ?? 1);
    if (opts.once && !opts.hold) {
      backToIdle.current = window.setTimeout(() => {
        if (!dead.current && current.current === action) play(idleAnim, { fade: 0.25 });
      }, Math.max(0, len - 0.12) * 1000);
    }
    return len;
  };

  useEffect(() => {
    flasher.collect(object);
    const a = mixer.clipAction(clip(idleAnim) || clips[0]);
    a.play();
    a.time = phase;
    current.current = a;
    return () => {
      mixer.stopAllAction();
      if (backToIdle.current) window.clearTimeout(backToIdle.current);
    };
  }, [object]);

  useEffect(() => {
    group.current?.rotation.set(0, yaw, 0);
  }, []);

  useImperativeHandle(ref, () => ({
    get root() {
      return group.current!;
    },
    home,
    height,
    radius: 0.45,
    play,
    idle: () => {
      if (!dead.current) play(idleAnim, { fade: 0.2 });
    },
    moveTo: (p, sec, anim = 'Running_A') => {
      motion.faceTo(p);
      if (anim) play(anim, { fade: 0.1 });
      return motion.moveTo(p, sec);
    },
    faceTo: (p) => motion.faceTo(p),
    faceHome: () => motion.setYaw(yaw),
    flash: (c) => flasher.flash(c),
    setDead: (d) => {
      if (d === dead.current) return;
      dead.current = d;
      if (d) play('Death_A', { hold: true, fade: 0.1 });
      else {
        const len = play('Lie_StandUp', { once: true, fade: 0.05 });
        if (!len) play(idleAnim);
      }
    },
    isDead: () => dead.current,
  }));

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    mixer.update(d);
    motion.update(d);
    flasher.update(d);
  });

  return (
    <group ref={group} position={position}>
      <primitive object={object} scale={scale} />
      {children}
      {/* 腳下的圓形影子（比即時陰影省效能） */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.02}>
        <circleGeometry args={[0.42, 24]} />
        <meshBasicMaterial color="#000" transparent opacity={0.35} depthWrite={false} />
      </mesh>
    </group>
  );
});
