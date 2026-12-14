import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import type { CamKey } from './endingData';

export type TRef = React.MutableRefObject<number>;

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (x: number) => {
  const k = clamp01(x);
  return k * k * (3 - 2 * k);
};

/** 時間軸的時鐘：在場景載入完成後才開始計時（掛在 Suspense 裡面） */
export function Clock({ tRef, onStart }: { tRef: TRef; onStart: () => void }) {
  const start = useRef(0);
  const last = useRef(0);
  useEffect(() => {
    start.current = performance.now() - tRef.current * 1000;
    last.current = performance.now();
    onStart();
    if (import.meta.env.VITE_TEST === '1') {
      // 測試版專用：暫停時鐘、跳到指定秒數
      const w = window as unknown as { __endingSeek?: (s: number) => void };
      w.__endingSeek = (s) => {
        start.current = performance.now() - s * 1000;
      };
    }
  }, []);
  useFrame(() => {
    const now = performance.now();
    if (import.meta.env.VITE_TEST === '1' && (window as unknown as { __endingFreeze?: boolean }).__endingFreeze) {
      start.current += now - last.current;
    }
    last.current = now;
    tRef.current = (now - start.current) / 1000;
  });
  return null;
}

/** 到了指定秒數就執行一次（可一次排很多個） */
export function useCues(tRef: TRef, cues: [number, () => void][]) {
  const fired = useRef<boolean[]>([]);
  const latest = useRef(cues);
  latest.current = cues;
  useFrame(() => {
    const t = tRef.current;
    latest.current.forEach(([at, fn], i) => {
      if (!fired.current[i] && t >= at) {
        fired.current[i] = true;
        fn();
      }
    });
  });
}

/** 電影鏡頭：在鏡頭關鍵點之間平滑移動，直式手機自動拉遠 */
export function CineCamera({ tRef, keys, shake }: { tRef: TRef; keys: CamKey[]; shake?: (t: number) => number }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const pos = useRef(new THREE.Vector3());
  const look = useRef(new THREE.Vector3());
  useFrame(() => {
    const t = tRef.current;
    let i = 0;
    while (i < keys.length - 2 && t >= keys[i + 1].t) i++;
    const a = keys[i];
    const b = keys[Math.min(keys.length - 1, i + 1)];
    const k = b.t > a.t ? smooth((t - a.t) / (b.t - a.t)) : 1;
    pos.current.set(...a.pos).lerp(new THREE.Vector3(...b.pos), k);
    look.current.set(...a.look).lerp(new THREE.Vector3(...b.look), k);
    const aspect = size.width / Math.max(1, size.height);
    const portrait = aspect < 1;
    if (portrait) pos.current.sub(look.current).multiplyScalar(1.5).add(look.current);
    const fov = portrait ? 52 : 42;
    if (Math.abs(camera.fov - fov) > 1e-3 || Math.abs(camera.aspect - aspect) > 1e-4) {
      camera.fov = fov;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
    const s = shake ? shake(t) : 0;
    camera.position.copy(pos.current);
    if (s > 0) camera.position.add(new THREE.Vector3(Math.sin(t * 53) * s, Math.sin(t * 61 + 1) * s, Math.sin(t * 47 + 2) * s));
    camera.lookAt(look.current);
  });
  return null;
}

/** 把場景調成夜晚：換背景與霧色，並把場景裡原有的燈光調暗 */
export function NightGrade({ bg, scale }: { bg: string; scale: number }) {
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const saved: [THREE.Light, number][] = [];
    scene.traverse((o) => {
      const l = o as THREE.Light;
      if (l.isLight && (l.type === 'DirectionalLight' || l.type === 'HemisphereLight' || l.type === 'AmbientLight')) {
        saved.push([l, l.intensity]);
        l.intensity *= scale;
      }
    });
    const oldBg = scene.background;
    const oldFog = scene.fog;
    scene.background = new THREE.Color(bg);
    scene.fog = new THREE.Fog(bg, 16, 46);
    return () => {
      saved.forEach(([l, v]) => (l.intensity = v));
      scene.background = oldBg;
      scene.fog = oldFog;
    };
  }, []);
  return null;
}
