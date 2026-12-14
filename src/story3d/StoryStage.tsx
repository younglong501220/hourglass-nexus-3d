import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import type { StoryChoice, StoryStep } from '../types/game';
import { ERAS_DATA } from '../data/eras';
import { soundManager } from '../audio/soundManager';
import { Map as MapIcon, Send, Sparkles, PenLine } from 'lucide-react';
import { WarpOverlay } from '../world3d/WarpOverlay';
import { WARP_MS_FALLBACK } from '../world3d/warpInfo';
import { VISIONS, VisionKind, parseSpeaker, pickGesture } from './storyCast';
import { STEP_TO_ENDING } from '../ending3d/endingData';

// 3D 劇情舞台分開載入
const Story3D = lazy(() => import('./Story3D'));
// 結局過場也分開載入
const EndingCutscene = lazy(() => import('../ending3d/EndingCutscene'));

const VISION_MS = 4300;
const CHAR_MS = 28; // 打字速度：每個字 28 毫秒

interface Props {
  step: StoryStep;
  partyIds: string[];
  causalityFlags: Record<string, boolean>;
  onSelectChoice: (choice: StoryChoice) => void;
  onCustomAction: (text: string) => void;
  onGoMap: () => void;
  onGoMatrix: () => void;
  notification?: string | null;
  onDismissNotification?: () => void;
}

export const StoryStage: React.FC<Props> = ({
  step,
  partyIds,
  causalityFlags,
  onSelectChoice,
  onCustomAction,
  onGoMap,
  onGoMatrix,
  notification,
  onDismissNotification,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const [hudFrac, setHudFrac] = useState(0.4);
  const [hudRight, setHudRight] = useState(0);
  const [shown, setShown] = useState(0);
  const [lineId, setLineId] = useState(1);
  const [vision, setVision] = useState<{ kind: VisionKind; t0: number; choice: StoryChoice } | null>(null);
  const [visionPhase, setVisionPhase] = useState<'before' | 'after'>('before');
  const [warp, setWarp] = useState<{ from: StoryStep['era']; to: StoryStep['era']; t0: number } | null>(null);
  const [custom, setCustom] = useState('');
  const [showCustom, setShowCustom] = useState(false);
  const busy = !!vision || !!warp;
  // 演到結局場景時，先播一段 3D 結局過場
  const endingKind = STEP_TO_ENDING[step.id];
  const [cutsceneSeen, setCutsceneSeen] = useState<string | null>(null);
  const showCutscene = !!endingKind && cutsceneSeen !== step.id;

  const sp = useMemo(() => parseSpeaker(step.speaker), [step.speaker]);
  const gest = useMemo(() => pickGesture(step.dialogue), [step.dialogue]);
  const total = step.dialogue.length;
  const done = shown >= total;

  useEffect(() => {
    stageRef.current?.scrollIntoView({ block: 'start' });
  }, []);

  // 換新台詞：重新打字、觸發說話動作
  useEffect(() => {
    setShown(0);
    setLineId((n) => n + 1);
    setShowCustom(false);
  }, [step.id, showCutscene]);

  useEffect(() => {
    if (done) return;
    const t = window.setInterval(() => setShown((n) => Math.min(total, n + 1)), CHAR_MS);
    return () => window.clearInterval(t);
  }, [step.id, done, total]);

  useEffect(() => {
    const st = stageRef.current;
    const hud = hudRef.current;
    if (!st || !hud || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      if (hud.offsetWidth < st.offsetWidth * 0.75) {
        setHudFrac(0);
        setHudRight(Math.round((hud.offsetWidth / Math.max(1, st.offsetWidth)) * 50) / 50);
      } else {
        const f = Math.min(0.62, Math.max(0, (hud.offsetHeight - 12) / Math.max(1, st.offsetHeight)));
        setHudFrac(Math.round(f * 50) / 50);
        setHudRight(0);
      }
    });
    ro.observe(st);
    ro.observe(hud);
    return () => ro.disconnect();
  }, [!!vision, showCutscene]);

  const finishVision = (choice: StoryChoice) => {
    setVision(null);
    onSelectChoice(choice);
  };

  // 未來幻視自動播完
  useEffect(() => {
    if (!vision) return;
    setVisionPhase('before');
    const a = window.setTimeout(() => setVisionPhase('after'), 1500);
    const b = window.setTimeout(() => finishVision(vision.choice), VISION_MS);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, [vision?.t0]);

  const choose = (choice: StoryChoice) => {
    if (busy) return;
    soundManager.playSelect();
    const key = choice.butterflyKey as VisionKind | undefined;
    if (key && VISIONS[key] && !causalityFlags[key]) {
      // 改寫因果：先看一段未來的變化
      setVision({ kind: key, t0: performance.now(), choice });
      return;
    }
    if (choice.teleportEra && choice.teleportEra !== step.era && !choice.startBattleEnemyId) {
      // 穿越時代：沙漏之力・時流扭曲
      setWarp({ from: step.era, to: choice.teleportEra, t0: performance.now() });
      window.setTimeout(() => onSelectChoice(choice), WARP_MS_FALLBACK * 0.45);
      return;
    }
    onSelectChoice(choice);
  };

  const submitCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!custom.trim() || busy) return;
    soundManager.playSelect();
    onCustomAction(custom.trim());
    setCustom('');
  };

  const era = ERAS_DATA[step.era];
  const v = vision ? VISIONS[vision.kind] : null;
  const speakerName = step.speaker;

  return (
    <div className="w-full max-w-5xl mx-auto flex flex-col gap-3">
      <div
        ref={stageRef}
        className="b3d-stage relative w-full snes-window overflow-hidden p-0 scroll-mt-[118px] md:scroll-mt-[72px] h-[calc(100svh-122px)] md:h-[calc(100svh-84px)] min-h-[460px] max-h-[820px]"
      >
        {showCutscene && (
          <Suspense fallback={null}>
            <EndingCutscene kind={endingKind} partyIds={partyIds} onDone={() => setCutsceneSeen(step.id)} />
          </Suspense>
        )}
        {!showCutscene && (
        <Suspense fallback={null}>
          <Story3D
            className="absolute inset-0"
            era={step.era}
            oasis={!!causalityFlags['seed_planted']}
            partyIds={partyIds}
            speaker={sp.id}
            hologram={sp.hologram}
            lineId={lineId}
            gesture={gest.speaker}
            listenerGesture={gest.listeners}
            vision={vision ? { kind: vision.kind, t0: vision.t0 } : null}
            warpT0={warp?.t0 ?? null}
            warpMs={WARP_MS_FALLBACK}
            bottomInset={vision ? 0 : hudFrac}
            rightInset={vision ? 0 : hudRight}
          />
        </Suspense>
        )}

        {/* 上方：章節名稱與捷徑 */}
        {!vision && !showCutscene && (
          <div className="b3d-top z-10 absolute inset-x-0 top-0 p-2 sm:p-3 bg-gradient-to-b from-slate-950/80 to-transparent flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] sm:text-[11px] font-mono text-amber-300/90 truncate">
                {era.timePeriod}・{era.name}
              </div>
              <h2 className="text-base sm:text-xl font-extrabold text-white drop-shadow font-serif-cinzel truncate">{step.title}</h2>
            </div>
            <div className="flex gap-1.5 shrink-0">
              <button onClick={onGoMap} className="text-[11px] px-2 py-1 rounded border border-blue-700 bg-blue-950/80 text-white flex items-center gap-1">
                <MapIcon className="w-3.5 h-3.5" /> 地圖
              </button>
              <button onClick={onGoMatrix} className="text-[11px] px-2 py-1 rounded border border-amber-600 bg-amber-950/80 text-amber-200">
                🦋 因果
              </button>
            </div>
          </div>
        )}

        {/* 未來幻視的字幕 */}
        {vision && v && (
          <button onClick={() => finishVision(vision.choice)} className="z-20 absolute inset-0 flex flex-col justify-between p-3 sm:p-5 text-left">
            <div className="self-center mt-2 px-3 py-1 rounded-full bg-amber-950/85 border border-amber-400 text-amber-200 text-xs sm:text-sm font-bold tracking-widest">
              🦋 蝴蝶效應・未來幻視
            </div>
            <div className="w-full">
              <div
                key={visionPhase}
                className={`mx-auto max-w-2xl text-center text-base sm:text-2xl font-extrabold drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] ${
                  visionPhase === 'after' ? 'text-amber-100' : 'text-slate-200'
                } animate-[fadeIn_0.6s_ease-out]`}
              >
                {visionPhase === 'before' ? v.before : v.after}
              </div>
              <div className="mt-2 text-center text-[11px] text-slate-300/80">點一下略過</div>
            </div>
          </button>
        )}

        {/* 下方：對話框與選項 */}
        {!vision && !showCutscene && (
          <div ref={hudRef} className="b3d-hud z-10 absolute inset-x-0 bottom-0 px-1.5 pb-1.5 pt-6 sm:px-3 sm:pb-3 bg-gradient-to-t from-slate-950/95 via-slate-950/85 to-transparent">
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

              <div
                onClick={() => setShown(total)}
                className="relative rounded-lg border-2 border-amber-500/70 bg-slate-950/90 px-3 pt-4 pb-2 sm:px-4 sm:pt-5 cursor-pointer"
              >
                <div className="absolute -top-3 left-3 px-2.5 py-0.5 rounded bg-amber-500 text-slate-950 text-xs sm:text-sm font-black shadow">{speakerName}</div>
                <p className="text-[13px] sm:text-[15px] leading-relaxed text-slate-100 whitespace-pre-line max-h-[26svh] overflow-y-auto font-sans-tc">
                  {step.dialogue.slice(0, shown)}
                  {!done && <span className="inline-block w-2 h-4 align-middle bg-amber-300 ml-0.5 animate-pulse" />}
                </p>
                {!done && <div className="text-right text-[10px] text-slate-500">點一下顯示全文</div>}
              </div>

              {done && (
                <div className="flex flex-col gap-1.5 max-h-[30svh] overflow-y-auto">
                  {step.choices.map((c, i) => (
                    <button
                      key={i}
                      disabled={busy}
                      onClick={() => choose(c)}
                      className="min-h-[44px] px-3 py-2 rounded-lg border border-blue-700/80 bg-blue-950/85 hover:bg-blue-900 hover:border-amber-400 text-left text-[12px] sm:text-sm text-slate-100 flex items-start gap-2"
                    >
                      <span className="text-amber-400 font-bold">▶</span>
                      <span className="flex-1 leading-snug">{c.text}</span>
                      {c.butterflyKey && !causalityFlags[c.butterflyKey] && <span className="shrink-0 text-[10px] text-amber-300">🦋 改寫因果</span>}
                      {c.teleportEra && c.teleportEra !== step.era && <span className="shrink-0 text-[10px] text-sky-300">🌀 穿越</span>}
                      {c.startBattleEnemyId && <span className="shrink-0 text-[10px] text-rose-300">⚔️ 戰鬥</span>}
                    </button>
                  ))}
                  {step.isCustomActionAllowed &&
                    (showCustom ? (
                      <form onSubmit={submitCustom} className="flex items-center gap-1.5">
                        <input
                          value={custom}
                          onChange={(e) => setCustom(e.target.value)}
                          autoFocus
                          placeholder="輸入你想做的行動，例如：呼喚警衛隊"
                          className="flex-1 min-w-0 bg-slate-950/90 border border-blue-800 rounded px-2.5 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                        />
                        <button type="submit" disabled={!custom.trim()} className="px-3 py-2 rounded bg-amber-600 disabled:opacity-50 text-slate-950 text-xs font-bold flex items-center gap-1">
                          <Send className="w-3.5 h-3.5" /> 執行
                        </button>
                      </form>
                    ) : (
                      <button onClick={() => setShowCustom(true)} className="self-start text-[11px] px-2 py-1 rounded border border-slate-700 text-slate-300 flex items-center gap-1">
                        <PenLine className="w-3.5 h-3.5" /> 自訂行動
                      </button>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}

        {warp && !showCutscene && <WarpOverlay from={warp.from} to={warp.to} onDone={() => setWarp(null)} />}
      </div>
    </div>
  );
};
