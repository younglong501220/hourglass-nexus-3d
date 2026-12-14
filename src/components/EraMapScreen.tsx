import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { EraId } from '../types/game';
import { ERAS_DATA } from '../data/eras';
import { soundManager } from '../audio/soundManager';
import { Sparkles, Swords, MessageSquare, X, Footprints } from 'lucide-react';
import type { WorldApi } from '../world3d/EraWorld3D';
import { WARP_MS_FALLBACK, warpYears } from '../world3d/warpInfo';

// 3D 時代地圖分開載入：遊戲先開起來，地圖再補上
const EraWorld3D = lazy(() => import('../world3d/EraWorld3D'));

interface EraMapScreenProps {
  currentEra: EraId;
  onSelectEra: (eraId: EraId) => void;
  onSelectLandmark: (landmarkId: string, actionType: string) => void;
  causalityFlags: Record<string, boolean>;
  partyIds: string[];
  notification?: string | null;
  onDismissNotification?: () => void;
}

const ERA_KEYS: EraId[] = ['BC_65M', 'AD_600', 'AD_1000', 'AD_2300', 'END_OF_TIME'];

const ACTION_LABEL: Record<string, { label: string; icon: React.ReactNode; cls: string; tag: string }> = {
  boss: { label: '拔劍決鬥（進入 ATB 戰鬥）', icon: <Swords className="w-4 h-4" />, cls: 'bg-red-700 hover:bg-red-600 text-white', tag: '⚔️ 時代強敵' },
  butterfly: { label: '干涉因果事件', icon: <Sparkles className="w-4 h-4" />, cls: 'bg-amber-500 hover:bg-amber-400 text-slate-950', tag: '🦋 蝴蝶節點' },
  talk: { label: '調查與交涉', icon: <MessageSquare className="w-4 h-4" />, cls: 'bg-blue-700 hover:bg-blue-600 text-white', tag: '💬 探索交涉' },
  explore: { label: '調查與交涉', icon: <MessageSquare className="w-4 h-4" />, cls: 'bg-blue-700 hover:bg-blue-600 text-white', tag: '🔍 探索' },
};

function Loading3D() {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-amber-200 text-sm font-mono">
      <div className="w-10 h-10 border-4 border-amber-400/30 border-t-amber-300 rounded-full animate-spin" />
      載入 3D 時代地圖…
    </div>
  );
}

/** 時流扭曲的畫面效果：旋轉的時光漩渦＋年份飛快倒轉／前進 */
function WarpOverlay({ from, to, onDone }: { from: EraId; to: EraId; onDone: () => void }) {
  const [year, setYear] = useState(warpYears(from).label);
  useEffect(() => {
    const a = warpYears(from);
    const b = warpYears(to);
    const t0 = performance.now();
    let raf = 0;
    const tick = () => {
      const k = Math.min(1, (performance.now() - t0) / (WARP_MS_FALLBACK * 0.8));
      if (a.value === null || b.value === null) {
        // 往返「永恆維度」：數字亂跳後定格
        setYear(k < 0.85 ? `砂曆 ${Math.floor(Math.random() * 99999).toLocaleString()} 年` : b.label);
      } else {
        const e = 1 - Math.pow(1 - k, 3);
        const v = Math.round(a.value + (b.value - a.value) * e);
        setYear(k >= 1 ? b.label : v < 0 ? `砂曆前 ${(-v).toLocaleString()} 年` : `砂曆 ${v.toLocaleString()} 年`);
      }
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const t = window.setTimeout(onDone, WARP_MS_FALLBACK);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t);
    };
  }, []);
  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden warp-overlay">
      <div className="absolute left-1/2 top-1/2 w-[220vmax] h-[220vmax] -translate-x-1/2 -translate-y-1/2 warp-swirl" />
      <div className="absolute inset-0 warp-flash" />
      <div className="absolute inset-x-0 top-[38%] flex flex-col items-center gap-1 text-center warp-text">
        <div className="text-[11px] sm:text-xs tracking-[0.3em] text-amber-200/90 font-bold">⏳ 沙漏之力・時流扭曲</div>
        <div className="text-2xl sm:text-4xl font-black text-white drop-shadow-[0_0_12px_rgba(255,210,120,0.9)] tabular-nums">{year}</div>
        <div className="text-sm sm:text-base text-amber-100 font-bold">
          {ERAS_DATA[from].name} → {ERAS_DATA[to].name}
        </div>
      </div>
    </div>
  );
}

export const EraMapScreen: React.FC<EraMapScreenProps> = ({
  currentEra,
  onSelectEra,
  onSelectLandmark,
  causalityFlags,
  partyIds,
  notification,
  onDismissNotification,
}) => {
  const era = ERAS_DATA[currentEra];
  const world = useRef<WorldApi>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const [hudFrac, setHudFrac] = useState(0.3);
  const [hudRight, setHudRight] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [arrived, setArrived] = useState<string | null>(null);
  const [warping, setWarping] = useState<{ from: EraId; to: EraId } | null>(null);
  const [busy, setBusy] = useState(false);
  const [showInfo, setShowInfo] = useState(false);

  useEffect(() => {
    stageRef.current?.scrollIntoView({ block: 'start' });
  }, []);

  // 量出下方面板的高度，讓 3D 鏡頭只對準沒被蓋住的地方
  useEffect(() => {
    const st = stageRef.current;
    const hud = hudRef.current;
    if (!st || !hud || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      if (hud.offsetWidth < st.offsetWidth * 0.75) {
        // 手機橫放：面板在右邊
        setHudFrac(0);
        setHudRight(Math.round((hud.offsetWidth / Math.max(1, st.offsetWidth)) * 50) / 50);
      } else {
        const f = Math.min(0.55, Math.max(0, (hud.offsetHeight - 12) / Math.max(1, st.offsetHeight)));
        setHudFrac(Math.round(f * 50) / 50);
        setHudRight(0);
      }
    });
    ro.observe(st);
    ro.observe(hud);
    return () => ro.disconnect();
  }, []);

  // 換時代時清掉選取
  useEffect(() => {
    setSelected(null);
    setArrived(null);
  }, [currentEra]);

  const travel = (to: EraId) => {
    if (to === currentEra || warping) return;
    soundManager.playTimeGateWarp();
    setSelected(null);
    setArrived(null);
    setWarping({ from: currentEra, to });
    if (world.current) world.current.warp(() => onSelectEra(to));
    else window.setTimeout(() => onSelectEra(to), WARP_MS_FALLBACK * 0.45);
  };

  const goTo = (id: string) => {
    if (warping) return;
    soundManager.playCursor();
    setSelected(id);
    setArrived(null);
    world.current?.goToLandmark(id);
  };

  const onArrive = useCallback((id: string) => setArrived(id), []);
  const onWalkStart = useCallback((id: string | null) => {
    setArrived(null);
    if (id === null) setSelected(null);
  }, []);

  const doAction = (id: string, actionType: string) => {
    if (busy) return;
    soundManager.playSelect();
    const kind = id === 'eternal_streetlamp' ? 'heal' : actionType === 'boss' ? 'boss' : actionType === 'butterfly' ? 'butterfly' : 'talk';
    const ms = world.current?.act(id, kind as 'boss' | 'butterfly' | 'heal' | 'talk') ?? 0;
    setBusy(true);
    window.setTimeout(() => {
      setBusy(false);
      // 做完就收起說明卡，讓玩家看到地標的變化
      setSelected(null);
      setArrived(null);
      onSelectLandmark(id, actionType);
    }, ms);
  };

  const sel = era.landmarks.find((l) => l.id === selected) || null;
  const selAction = sel ? ACTION_LABEL[sel.actionType] || ACTION_LABEL.talk : null;
  const atSelected = !!sel && arrived === sel.id;

  return (
    <div className="w-full max-w-5xl mx-auto flex flex-col gap-3">
      <div
        ref={stageRef}
        className="b3d-stage relative w-full snes-window overflow-hidden p-0 scroll-mt-[118px] md:scroll-mt-[72px] h-[calc(100svh-122px)] md:h-[calc(100svh-84px)] min-h-[460px] max-h-[820px]"
      >
        <Suspense fallback={<Loading3D />}>
          <EraWorld3D
            ref={world}
            className="absolute inset-0"
            era={currentEra}
            flags={causalityFlags}
            partyIds={partyIds}
            landmarks={era.landmarks}
            selectedId={selected}
            bottomInset={hudFrac}
            rightInset={hudRight}
            onArrive={onArrive}
            onWalkStart={onWalkStart}
          />
        </Suspense>

        {/* 上方：時空指針（選時代）＋時代名稱 */}
        <div className="b3d-top z-10 absolute inset-x-0 top-0 p-2 sm:p-3 bg-gradient-to-b from-slate-950/85 via-slate-950/50 to-transparent pointer-events-none">
          <div className="flex gap-1.5 overflow-x-auto pb-1 pointer-events-auto">
            {ERA_KEYS.map((id) => {
              const e = ERAS_DATA[id];
              const on = id === currentEra;
              return (
                <button
                  key={id}
                  onClick={() => travel(id)}
                  disabled={!!warping}
                  className={`shrink-0 rounded-lg border px-2 py-1 text-left min-h-[40px] ${
                    on ? 'border-amber-400 bg-amber-950/80 shadow-[0_0_12px_rgba(245,158,11,0.45)]' : 'border-slate-600/80 bg-slate-950/70 hover:border-sky-400'
                  }`}
                >
                  <div className="text-[9px] sm:text-[10px] font-mono text-amber-300/90 leading-tight">{e.timePeriod}</div>
                  <div className="text-[11px] sm:text-xs font-bold text-white leading-tight whitespace-nowrap">
                    {on ? '📍 ' : '🌀 '}
                    {e.name}
                  </div>
                </button>
              );
            })}
          </div>
          <div className="mt-1 flex items-end justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-lg sm:text-2xl font-extrabold text-white drop-shadow font-serif-cinzel truncate">{era.name}</h2>
              <div className="text-[11px] sm:text-xs text-amber-200/90 truncate">{era.subtitle}</div>
            </div>
            <button
              onClick={() => setShowInfo((v) => !v)}
              className="pointer-events-auto shrink-0 text-[11px] px-2 py-1 rounded border border-slate-600 bg-slate-950/70 text-slate-200"
            >
              {showInfo ? '收起介紹' : '時代介紹'}
            </button>
          </div>
          {showInfo && <p className="mt-1 max-w-2xl text-[11px] sm:text-xs text-slate-100/95 leading-relaxed bg-slate-950/70 rounded p-2">{era.description}</p>}
          {currentEra === 'AD_2300' && (
            <div className={`mt-1 inline-block text-[11px] px-2 py-1 rounded ${causalityFlags['seed_planted'] ? 'bg-emerald-950/80 text-emerald-200' : 'bg-red-950/70 text-rose-200'}`}>
              {causalityFlags['seed_planted']
                ? '🌳 因果改寫生效：三萬年前的種子已讓廢土化為翠蔭綠洲！'
                : '🌧 酸雨廢土。提示：回到原始時代的火山口種下種子，未來就會改變。'}
            </div>
          )}
        </div>

        {/* 下方：通知、地標選單、地標說明卡 */}
        <div ref={hudRef} className="b3d-hud z-10 absolute inset-x-0 bottom-0 px-1.5 pb-1.5 pt-6 sm:px-2 sm:pb-2 bg-gradient-to-t from-slate-950/95 via-slate-950/80 to-transparent">
          <div className="max-w-3xl mx-auto flex flex-col gap-1.5">
            {notification && (
              <div className="rounded-lg border border-amber-500/70 bg-amber-950/90 p-2 text-[11px] sm:text-xs text-amber-100 flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <span className="flex-1">{notification}</span>
                <button onClick={onDismissNotification} className="shrink-0 px-2 py-0.5 rounded border border-amber-600 text-amber-300 font-bold">
                  確定
                </button>
              </div>
            )}

            {sel && selAction && (
              <div className="rounded-lg border border-blue-700/80 bg-slate-950/90 p-2 sm:p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-amber-300">{selAction.tag}</div>
                    <div className="text-sm sm:text-base font-bold text-white">
                      {sel.icon} {sel.name}
                    </div>
                  </div>
                  <button onClick={() => setSelected(null)} aria-label="關閉" className="p-1.5 rounded border border-slate-700 text-slate-400 hover:text-white">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-[11px] sm:text-xs text-slate-300 mt-1 leading-relaxed line-clamp-3">{sel.description}</p>
                <button
                  disabled={!atSelected || busy}
                  onClick={() => doAction(sel.id, sel.actionType)}
                  className={`mt-2 w-full min-h-[44px] rounded-md font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60 ${selAction.cls}`}
                >
                  {atSelected ? (
                    <>
                      {selAction.icon} {sel.id === 'eternal_streetlamp' ? '在星燈下休息（全員完全回復）' : selAction.label}
                    </>
                  ) : (
                    <>
                      <Footprints className="w-4 h-4" /> 前往中…
                    </>
                  )}
                </button>
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5">
              {era.landmarks.map((lm) => {
                const a = ACTION_LABEL[lm.actionType] || ACTION_LABEL.talk;
                return (
                  <button
                    key={lm.id}
                    onClick={() => goTo(lm.id)}
                    disabled={!!warping}
                    className={`min-h-[44px] rounded-md border px-1.5 py-1 text-left ${
                      selected === lm.id ? 'border-amber-400 bg-amber-950/70' : 'border-slate-700 bg-slate-950/80 hover:border-sky-400'
                    }`}
                  >
                    <div className="text-[10px] text-slate-400">{a.tag}</div>
                    <div className="text-[11px] sm:text-xs font-bold text-white line-clamp-2 leading-tight">
                      {lm.icon} {lm.name}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="hidden sm:block text-[10px] text-slate-500 text-center">點地面讓隊伍走過去；點地標或下方按鈕就會走到地標前。點上方的時代可以穿越時空。</div>
          </div>
        </div>

        {warping && <WarpOverlay from={warping.from} to={warping.to} onDone={() => setWarping(null)} />}
      </div>
    </div>
  );
};
