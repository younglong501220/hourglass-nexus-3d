import * as THREE from 'three';

/** 3D 戰場上每個角色（夥伴或敵人）都提供同一組操作，方便戰鬥演出統一指揮 */
export interface ActorHandle {
  root: THREE.Group;
  home: THREE.Vector3;
  /** 角色大概的高度（決定傷害數字、特效的位置） */
  height: number;
  /** 正面寬度的一半（近戰時要停在多遠） */
  radius: number;
  /** 播放動作，回傳動作長度（秒）。once：播完回待機；hold：停在最後一格 */
  play(name: string, opts?: { once?: boolean; hold?: boolean; fade?: number; speed?: number }): number;
  idle(): void;
  moveTo(p: THREE.Vector3, sec: number, anim?: string): Promise<void>;
  faceTo(p: THREE.Vector3): void;
  faceHome(): void;
  /** 受擊時全身閃一下 */
  flash(color?: string): void;
  setDead(dead: boolean): void;
  isDead(): boolean;
}

export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** 平滑移動與轉身，給每個角色在 useFrame 裡呼叫 */
export class Motion {
  private from = new THREE.Vector3();
  private to = new THREE.Vector3();
  private t = 1;
  private dur = 1;
  private resolve: (() => void) | null = null;
  private targetYaw: number | null = null;

  constructor(private root: () => THREE.Group | null) {}

  moveTo(p: THREE.Vector3, sec: number): Promise<void> {
    const g = this.root();
    if (!g) return Promise.resolve();
    this.resolve?.();
    this.from.copy(g.position);
    this.to.copy(p);
    this.t = 0;
    this.dur = Math.max(0.01, sec);
    return new Promise((r) => (this.resolve = r));
  }

  faceTo(p: THREE.Vector3) {
    const g = this.root();
    if (!g) return;
    const dx = p.x - g.position.x;
    const dz = p.z - g.position.z;
    if (Math.abs(dx) + Math.abs(dz) < 1e-4) return;
    this.targetYaw = Math.atan2(dx, dz);
  }

  setYaw(yaw: number) {
    this.targetYaw = yaw;
  }

  update(dt: number) {
    const g = this.root();
    if (!g) return;
    if (this.t < 1) {
      this.t = Math.min(1, this.t + dt / this.dur);
      const k = this.t < 0.5 ? 2 * this.t * this.t : 1 - Math.pow(-2 * this.t + 2, 2) / 2;
      g.position.lerpVectors(this.from, this.to, k);
      if (this.t >= 1) {
        const r = this.resolve;
        this.resolve = null;
        r?.();
      }
    }
    if (this.targetYaw !== null) {
      let d = this.targetYaw - g.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      g.rotation.y += d * Math.min(1, dt * 12);
      if (Math.abs(d) < 0.002) {
        g.rotation.y = this.targetYaw;
        this.targetYaw = null;
      }
    }
  }
}

/** 受擊閃光：把材質的自發光暫時調亮再慢慢退掉 */
export class Flasher {
  private mats: THREE.MeshStandardMaterial[] = [];
  private base: THREE.Color[] = [];
  private level = 0;
  private color = new THREE.Color('#ffffff');

  collect(obj: THREE.Object3D) {
    this.mats = [];
    this.base = [];
    obj.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | THREE.MeshStandardMaterial[] | undefined;
      if (!m) return;
      for (const mm of Array.isArray(m) ? m : [m]) {
        if (mm && 'emissive' in mm && !this.mats.includes(mm)) {
          this.mats.push(mm);
          this.base.push(mm.emissive.clone());
        }
      }
    });
  }

  flash(color = '#ffffff') {
    this.color.set(color);
    this.level = 1;
  }

  update(dt: number) {
    if (this.level <= 0) return;
    this.level = Math.max(0, this.level - dt * 4);
    this.mats.forEach((m, i) => {
      m.emissive.copy(this.base[i]).lerp(this.color, this.level * 0.85);
    });
  }
}
