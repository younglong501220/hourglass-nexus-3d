import React, { Suspense, useRef, useState } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import type { ActorHandle } from '../battle3d/actor';
import { Humanoid } from '../battle3d/Humanoid';
import { Dino, OmegaCore } from '../battle3d/Monsters';
import { Arena } from '../battle3d/Arena';
import { Fx, FxLayer } from '../battle3d/Effects';
import { HERO_LOOKS, MODEL_URL } from '../battle3d/assets';
import { CineCamera, Clock, NightGrade, TRef, useCues } from './director';
import { ENDINGS, EndingKind, V3 } from './endingData';
import { Dome, FireworkShow, FireworkSpec, GrayWindow, Goggles, LampGlow, MiniHourglass, PlantedSword, Rain, StarGate, TideShell, TimeShip, WorldTree } from './props';

useGLTF.preload(MODEL_URL.trex, false, true);
useGLTF.preload(MODEL_URL.raptor, false, true);

export interface SceneProps {
  tRef: TRef;
  onStart: () => void;
  partyIds: string[];
}

const ANIMS = [MODEL_URL.animsHero];
const v3 = (p: V3) => new THREE.Vector3(...p);
const FACE_CAM = new THREE.Vector3(0, 0, 60);

/** 共用：特效清單、角色登記表 */
function useStage() {
  const A = useRef<Record<string, ActorHandle | null>>({});
  const [fx, setFx] = useState<Fx[]>([]);
  const seq = useRef(1);
  const emit = (f: object) => setFx((l) => [...l, { ...f, id: seq.current++ } as Fx]);
  const reg = (k: string) => (r: ActorHandle | null) => {
    A.current[k] = r;
  };
  const layer = <FxLayer list={fx} onDone={(id) => setFx((l) => l.filter((x) => x.id !== id))} />;
  const act = (k: string) => A.current[k];
  const hide = (k: string) => {
    const a = A.current[k];
    if (a?.root) a.root.visible = false;
  };
  return { emit, reg, layer, act, hide };
}

function Hero({ id, at, yaw, reg, phase = 0 }: { id: string; at: V3; yaw: number; reg: (r: ActorHandle | null) => void; phase?: number }) {
  const look = HERO_LOOKS[id];
  return <Humanoid ref={reg} model={look.model} anims={ANIMS} show={look.show} tint={look.tint} metal={look.metal} height={look.height} position={at} yaw={yaw} phase={phase} />;
}

const SURVIVOR_SHOW = ['Knight_Body', 'Knight_Head', 'Knight_ArmLeft', 'Knight_ArmRight', 'Knight_LegLeft', 'Knight_LegRight', 'Knight_Cape', 'Knight_Helmet'];
const SURVIVOR_TINTS = ['#9a8a70', '#8a9a80', '#a08a8a', '#8a8aa0', '#a09a70'];

function Survivor({ at, yaw, reg, tint }: { at: V3; yaw: number; reg: (r: ActorHandle | null) => void; tint: string }) {
  return <Humanoid ref={reg} model={MODEL_URL.knight} anims={ANIMS} show={SURVIVOR_SHOW} tint={[{ match: 'Knight', color: tint }]} height={1.6} position={at} yaw={yaw} />;
}

const pickParty = (ids: string[], must: string[]) => {
  const out = [...must];
  for (const id of ids) if (out.length < 3 && !out.includes(id) && HERO_LOOKS[id]) out.push(id);
  for (const id of ['marle', 'robo', 'ayla', 'magus', 'lucca', 'cross']) if (out.length < 3 && !out.includes(id)) out.push(id);
  return out.slice(0, 3);
};

/* ============================ 結局一：翠蔭綠洲 ============================ */
const PARADISE_PARTY: V3[] = [[-1.4, 0, 2.6], [0, 0, 3], [1.4, 0, 2.6]];
const SURV_START: V3[] = [[-3.8, 0, -3.2], [-4.1, 0, -3.6], [-3.5, 0, -3.9], [-4.4, 0, -3], [-3.2, 0, -3.4]];
const SURV_END: V3[] = [[-5, 0, 0.2], [-3.4, 0, -0.6], [-1.9, 0, 0.3], [1.5, 0, -0.5], [3.1, 0, 0.1]];
const SHIP_AT: V3 = [5.5, 0, 1.5];

export function ParadiseScene({ tRef, onStart, partyIds }: SceneProps) {
  const S = useStage();
  const [oasis, setOasis] = useState(false);
  const [surv, setSurv] = useState(false);
  const party = pickParty(partyIds, ['cross', 'lucca', 'marle']);
  const cheerAll = () => party.forEach((id, i) => window.setTimeout(() => S.act(id)?.play('Cheer', { once: true }), i * 200));

  useCues(tRef, [
    [4.3, () => {
      setOasis(true);
      S.emit({ kind: 'pillar', at: [0, 0, -5], dur: 2.4, colors: ['#9affc8', '#ffd24a'] });
      S.emit({ kind: 'ring', at: [0, 0.05, -5], color: '#9affc8', dur: 1.8, size: 10 });
    }],
    [6, () => party.forEach((id, i) => S.emit({ kind: 'sparkle', at: [PARADISE_PARTY[i][0], 0.1, PARADISE_PARTY[i][2]], color: '#bfffd0', dur: 1.2 }))],
    [9.2, () => setSurv(true)],
    [9.7, () => {
      SURV_END.forEach((to, i) =>
        window.setTimeout(() => {
          const a = S.act('s' + i);
          a?.moveTo(v3(to), 3.2, 'Walking_A').then(() => {
            a.faceTo(v3([to[0], 0, -30]));
            window.setTimeout(() => a.play('Cheer', { once: true }), 400 + i * 150);
          });
        }, i * 350),
      );
    }],
    [14.2, cheerAll],
    [20.3, () => party.forEach((id, i) => S.act(id)?.play('Interact', { once: true, speed: 1.2 }))],
    [21.4, () => {
      party.forEach((id, i) => {
        const a = S.act(id);
        a?.moveTo(v3([SHIP_AT[0] - 0.8 + i * 0.8, 0, SHIP_AT[2] + 0.2]), 2.2, 'Walking_A');
      });
    }],
    [23.8, () => {
      party.forEach((id) => S.hide(id));
      S.emit({ kind: 'burst', at: [SHIP_AT[0], 1.2, SHIP_AT[2]], color: '#ffd27a', dur: 0.9, size: 1.3 });
    }],
    [24.2, () => {
      S.emit({ kind: 'pillar', at: [SHIP_AT[0], 0, SHIP_AT[2]], dur: 2.6, colors: ['#ffd27a', '#9ad8ff'] });
      S.emit({ kind: 'ring', at: [SHIP_AT[0], 0.05, SHIP_AT[2]], color: '#ffd27a', dur: 1.6, size: 7 });
    }],
  ]);

  return (
    <>
      <Clock tRef={tRef} onStart={onStart} />
      <Arena era="AD_2300" oasis={oasis} />
      <Dome pos={[-7.5, 0, -6]} />
      <Rain tRef={tRef} until={4.6} />
      <WorldTree tRef={tRef} from={1} to={6.2} pos={[0, 0, -5]} />
      {party.map((id, i) => (
        <Hero key={id} id={id} at={PARADISE_PARTY[i]} yaw={Math.PI} reg={S.reg(id)} phase={i * 0.4} />
      ))}
      {surv &&
        SURV_START.map((p, i) => <Survivor key={i} at={p} yaw={0.6} reg={S.reg('s' + i)} tint={SURVIVOR_TINTS[i]} />)}
      <TimeShip tRef={tRef} appear={16} land={19} depart={24.4} pos={SHIP_AT} />
      {S.layer}
      <CineCamera tRef={tRef} keys={ENDINGS.paradise.cam} />
    </>
  );
}

/* ============================ 結局二：永恆守望者 ============================ */
const GUARD_PARTY: V3[] = [[-1.6, 0, 2], [0, 0, 2.4], [1.6, 0, 2]];
const LAMP_AT: V3 = [7, 0, -5];
const EXIT_AT: V3 = [1, 0, -1.6];

export function GuardianScene({ tRef, onStart, partyIds }: SceneProps) {
  const S = useStage();
  const [core, setCore] = useState(true);
  const party = pickParty(partyIds, ['cross', 'lucca']);
  const [cross, lucca, third] = [party[0], party[1], party[2]];
  const coreAt: V3 = [0, 0, -4];
  const hit = (x: number): V3 => [x, 1.3, 2];

  useCues(tRef, [
    [1.0, () => {
      S.act(cross)?.play('1H_Melee_Attack_Slice_Diagonal', { once: true });
      S.act(lucca)?.play('1H_Ranged_Shoot', { once: true });
      S.act(third)?.play('2H_Ranged_Shoot', { once: true });
      S.emit({ kind: 'bolt', at: [0, 0, -4], color: '#9fd8ff', dur: 0.6 });
      S.emit({ kind: 'shot', from: hit(0), to: [0, 2.8, -4], color: '#ffb066', dur: 0.55, size: 1.2 });
      S.emit({ kind: 'shot', from: hit(1.6), to: [0, 2.8, -4], color: '#9ad8ff', dur: 0.6, size: 1.2 });
    }],
    [1.7, () => S.emit({ kind: 'burst', at: [0, 2.8, -4], color: '#c9a6ff', dur: 0.9, size: 1.4 })],
    [2.6, () => {
      S.act('core')?.setDead(true);
      S.emit({ kind: 'burst', at: [0, 2.8, -4], color: '#ffffff', dur: 1.4, size: 2.4 });
      S.emit({ kind: 'ring', at: [0, 0.05, -4], color: '#e8dcff', dur: 1.6, size: 12 });
      S.emit({ kind: 'pillar', at: [0, 0, -4], dur: 2, colors: ['#e8dcff', '#9ad8ff'] });
    }],
    [4.2, () => setCore(false)],
    [9.8, () => S.act(cross)?.moveTo(v3([5.2, 0, -2.7]), 3.4, 'Walking_A').then(() => {
      S.act(cross)?.faceTo(v3([-6.5, 0, -3.5]));
      S.act(cross)?.idle();
    })],
    [11.0, () => S.act(lucca)?.moveTo(v3([4.2, 0, -2.2]), 3.4, 'Walking_A').then(() => {
      S.act(lucca)?.faceTo(v3([5.2, 0, -2.7]));
      S.act(lucca)?.idle();
    })],
    [15.0, () => S.act(cross)?.play('Interact', { once: true })],
    [18.6, () => S.act(lucca)?.play('PickUp', { once: true })],
    [20.2, () => {
      S.act(lucca)?.moveTo(v3(EXIT_AT), 3, 'Walking_A');
      S.act(third)?.moveTo(v3(EXIT_AT), 3.4, 'Walking_A');
      S.emit({ kind: 'ring', at: [EXIT_AT[0], 0.05, EXIT_AT[2]], color: '#ffd27a', dur: 3, size: 4 });
      S.emit({ kind: 'pillar', at: [EXIT_AT[0], 0, EXIT_AT[2]], dur: 3.2, colors: ['#ffd27a', '#9ad8ff'] });
    }],
    [23.3, () => {
      S.hide(lucca);
      S.hide(third);
      S.emit({ kind: 'burst', at: [EXIT_AT[0], 1.2, EXIT_AT[2]], color: '#ffd27a', dur: 0.9, size: 1.2 });
    }],
  ]);

  return (
    <>
      <Clock tRef={tRef} onStart={onStart} />
      <Arena era="END_OF_TIME" />
      {core && <OmegaCore ref={S.reg('core')} size={1.5} position={coreAt} yaw={0} />}
      {party.map((id, i) => (
        <Hero key={id} id={id} at={GUARD_PARTY[i]} yaw={Math.PI} reg={S.reg(id)} phase={i * 0.4} />
      ))}
      <GrayWindow tRef={tRef} from={6.8} pos={[-4.8, 2.6, -2.6]} yaw={0.85} />
      <PlantedSword tRef={tRef} from={15.3} pos={[5.9, 0, -2.4]} />
      <Goggles tRef={tRef} from={19.2} pos={[5.0, 0.06, -1.9]} />
      <LampGlow tRef={tRef} from={23.5} pos={[LAMP_AT[0], 3, LAMP_AT[2]]} />
      {S.layer}
      <CineCamera tRef={tRef} keys={ENDINGS.guardian.cam} />
    </>
  );
}

/* ============================ 結局三：巨獸統治的大地 ============================ */
const RAPTORS: [V3, number][] = [
  [[-4, 0, 0], -1.2],
  [[3.8, 0, 0.6], -1.0],
  [[-6.5, 0, -3], -0.8],
  [[5.8, 0, -4], -1.3],
  [[-2.2, 0, 1.2], -1.5],
];
const TRIBE_START: V3[] = [[1.5, 0, 3.2], [2.4, 0, 2.4], [0.6, 0, 2.4], [-0.4, 0, 3.4], [1.4, 0, 4.2]];

export function DinoScene({ tRef, onStart, partyIds }: SceneProps) {
  const S = useStage();
  const [ph, setPh] = useState<'a' | 'b' | 'c'>('a');
  const party = pickParty(partyIds, ['cross']);

  useCues(tRef, [
    [1.4, () => party.forEach((id) => S.act('a' + id)?.play('Block', { once: true }))],
    [3.4, () => party.forEach((id) => S.act('a' + id)?.play('Hit_A', { once: true }))],
    [4.1, () => party.forEach((id) => S.act('a' + id)?.setDead(true))],
    [5.7, () => setPh('b')],
    [8.4, () => S.act('trex')?.play('attack', { once: true })],
    [10.6, () => S.act('trex')?.play('attack', { once: true })],
    [9.2, () => {
      RAPTORS.forEach(([p], i) => S.act('r' + i)?.moveTo(v3([p[0] + (i % 2 ? -2 : 2), 0, p[2] + 1.5]), 3.2));
    }],
    [12.4, () => {
      TRIBE_START.forEach((_, i) =>
        window.setTimeout(() => S.act('t' + i)?.moveTo(v3([-17, 0, -9 + i * 0.7]), 9.5, 'Walking_A'), i * 300),
      );
    }],
    [18.1, () => setPh('c')],
    [18.6, () => party.forEach((id) => S.act('c' + id)?.play('Death_A_Pose', { hold: true, fade: 0 }))],
    [19.9, () => {
      S.emit({ kind: 'ring', at: [0, 0.05, 1.8], color: '#ffd27a', dur: 2.2, size: 8 });
      party.forEach((id, i) => S.emit({ kind: 'sparkle', at: [DINO_PARTY[i][0], 0.1, DINO_PARTY[i][2]], color: '#ffe6a0', dur: 1.6 }));
    }],
    [21.6, () => party.forEach((id, i) => window.setTimeout(() => S.act('c' + id)?.play('Lie_StandUp', { once: true }), i * 350))],
  ]);

  const shake = (t: number) => (t > 8.4 && t < 9.4) || (t > 10.6 && t < 11.6) ? 0.1 : 0;
  return (
    <>
      <Clock tRef={tRef} onStart={onStart} />
      <Arena era={ph === 'b' ? 'BC_65M' : 'END_OF_TIME'} />
      {ph === 'a' && (
        <>
          <OmegaCore ref={S.reg('omega')} size={1.7} position={[0, 0, -4]} yaw={0} />
          <TideShell tRef={tRef} from={0.8} to={5} hideAt={5.8} pos={[0, 2.8, -4]} />
          {party.map((id, i) => (
            <Hero key={'a' + id} id={id} at={DINO_PARTY[i]} yaw={Math.PI} reg={S.reg('a' + id)} phase={i * 0.4} />
          ))}
        </>
      )}
      {ph === 'b' && (
        <Suspense fallback={null}>
          <Dino ref={S.reg('trex')} model={MODEL_URL.trex} length={7.5} lava position={[1, 0, -3.5]} yaw={-0.9} />
          {RAPTORS.map(([p, yaw], i) => (
            <Dino key={i} ref={S.reg('r' + i)} model={MODEL_URL.raptor} length={2.3} position={p} yaw={yaw} />
          ))}
          {TRIBE_START.map((p, i) => (
            <Hero key={i} id="ayla" at={p} yaw={-1.95} reg={S.reg('t' + i)} phase={i * 0.3} />
          ))}
        </Suspense>
      )}
      {ph === 'c' && (
        <>
          {party.map((id, i) => (
            <Hero key={'c' + id} id={id} at={DINO_PARTY[i]} yaw={Math.PI * 0.9} reg={S.reg('c' + id)} />
          ))}
          <MiniHourglass tRef={tRef} from={19.8} to={24} pos={[0, 5, 1.8]} />
          <LampGlow tRef={tRef} from={19.5} pos={[7, 3, -5]} />
        </>
      )}
      {S.layer}
      <CineCamera tRef={tRef} keys={ENDINGS.dino.cam} shake={shake} />
    </>
  );
}
const DINO_PARTY: V3[] = [[-1.5, 0, 2], [0, 0, 2.4], [1.5, 0, 2]];

/* ============================ 結局四：百年祭煙火大團圓 ============================ */
const GATE_AT: V3 = [0, 0, -5];
const LINEUP: Record<string, V3> = {
  ayla: [-4, 0, 1.7],
  marle: [-2.4, 0, 1.3],
  cross: [-0.8, 0, 1.0],
  lucca: [0.8, 0, 1.0],
  robo: [2.4, 0, 1.3],
  magus: [4, 0, 1.7],
};
const EMERGE: { id: string; at: number }[] = [
  { id: 'ayla', at: 5.0 },
  { id: 'marle', at: 8.0 },
  { id: 'robo', at: 11.0 },
  { id: 'magus', at: 14.0 },
];

const SHOW: FireworkSpec[] = (() => {
  const colors = ['#ff6a8a', '#ffd24a', '#6ad8ff', '#9aff8a', '#c49aff', '#ff9a4a'];
  let s = 11;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const times = [2.2, 3.8, 7.0, 9.8, 12.6, 15.2, 17.0];
  for (let t = 18.4; t < 31; t += 0.5 + rnd() * 0.3) times.push(t);
  [28.8, 28.9, 29.0, 29.1].forEach((t) => times.push(t));
  return times.map((t, i) => {
    const late = t > 18;
    return {
      t,
      x: (rnd() - 0.5) * (late ? 20 : 14),
      y: (late ? 6.5 : 5) + rnd() * (late ? 3.5 : 2.5),
      z: -8 - rnd() * 5,
      color: colors[i % colors.length],
      size: 0.9 + rnd() * 0.5,
    };
  });
})();

export function ReunionScene({ tRef, onStart }: SceneProps) {
  const S = useStage();
  const flare = useRef(0);
  const [emerged, setEmerged] = useState<string[]>([]);
  const cheerAll = () => Object.keys(LINEUP).forEach((id, i) => window.setTimeout(() => S.act(id)?.play('Cheer', { once: true }), i * 120));

  const emergeCues = EMERGE.flatMap(({ id, at }): [number, () => void][] => [
    [at, () => {
      flare.current = 1;
      setEmerged((l) => [...l, id]);
      S.emit({ kind: 'ring', at: [GATE_AT[0], 0.05, GATE_AT[2] + 0.6], color: '#7ad8ff', dur: 1.2, size: 4 });
      S.emit({ kind: 'sparkle', at: [GATE_AT[0], 0.2, GATE_AT[2] + 0.6], color: '#bfeaff', dur: 1.2 });
    }],
    [at + 0.35, () => {
      const a = S.act(id);
      a?.moveTo(v3(LINEUP[id]), 4, 'Walking_A').then(() => {
        a.faceTo(FACE_CAM);
        a.idle();
      });
    }],
  ]);

  useCues(tRef, [
    [0.5, () => (flare.current = 1)],
    ...emergeCues,
    [16.6, () => {
      ['cross', 'lucca'].forEach((id) => {
        const a = S.act(id);
        a?.moveTo(v3(LINEUP[id]), 3, 'Walking_A').then(() => {
          a.faceTo(FACE_CAM);
          a.idle();
        });
      });
    }],
    [20.0, cheerAll],
    [23.2, cheerAll],
    [26.4, cheerAll],
    [29.0, cheerAll],
  ]);

  return (
    <>
      <Clock tRef={tRef} onStart={onStart} />
      <Arena era="AD_1000" />
      <NightGrade bg="#070b24" scale={0.2} />
      <StarGate tRef={tRef} flare={flare} pos={GATE_AT} />
      <Hero id="cross" at={[-2.6, 0, -1.8]} yaw={2.5} reg={S.reg('cross')} />
      <Hero id="lucca" at={[2.6, 0, -1.8]} yaw={-2.5} reg={S.reg('lucca')} phase={0.5} />
      {emerged.map((id) => (
        <Hero key={id} id={id} at={[GATE_AT[0], 0, GATE_AT[2] + 0.7]} yaw={0} reg={S.reg(id)} />
      ))}
      <FireworkShow tRef={tRef} shots={SHOW} />
      <pointLight position={[0, 6, 6]} color="#ffd8a0" intensity={14} distance={24} />
      {S.layer}
      <CineCamera tRef={tRef} keys={ENDINGS.reunion.cam} />
    </>
  );
}

export const SCENES: Record<EndingKind, React.FC<SceneProps>> = {
  paradise: ParadiseScene,
  guardian: GuardianScene,
  dino: DinoScene,
  reunion: ReunionScene,
};
