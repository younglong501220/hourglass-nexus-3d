import React, { useEffect, useState } from 'react';
import { X, BookOpen } from 'lucide-react';
import { soundManager } from '../audio/soundManager';

interface GuideModalProps {
  open: boolean;
  onClose: () => void;
}

type Section = 'intro' | 'screens' | 'battle' | 'causality' | 'tips' | 'music';

const SECTIONS: { id: Section; label: string }[] = [
  { id: 'intro', label: '故事與目標' },
  { id: 'screens', label: '畫面說明' },
  { id: 'battle', label: 'ATB 戰鬥' },
  { id: 'causality', label: '因果與結局' },
  { id: 'tips', label: '玩法建議' },
  { id: 'music', label: '背景音樂' },
];

const H = ({ children }: { children: React.ReactNode }) => (
  <h4 className="text-amber-300 font-bold text-sm mt-4 mb-1.5 first:mt-0">{children}</h4>
);

/** 遊戲說明與玩法建議（第一次進入遊戲會自動打開一次，之後可從頂部「說明」再開） */
export const GuideModal: React.FC<GuideModalProps> = ({ open, onClose }) => {
  const [section, setSection] = useState<Section>('intro');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="遊戲說明與玩法建議"
        onClick={(e) => e.stopPropagation()}
        className="snes-window w-full max-w-2xl max-h-[88vh] flex flex-col text-slate-200"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-blue-900/60">
          <div className="flex items-center gap-2 font-bold text-white">
            <BookOpen className="w-5 h-5 text-amber-400" />
            <span>遊戲說明與玩法建議</span>
          </div>
          <button
            onClick={onClose}
            aria-label="關閉說明"
            className="p-2 rounded border border-slate-700 text-slate-400 hover:text-white min-w-[40px] min-h-[40px] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-1.5 px-3 py-2 overflow-x-auto border-b border-blue-900/40 shrink-0" role="tablist">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              role="tab"
              aria-selected={section === s.id}
              onClick={() => {
                soundManager.playCursor();
                setSection(s.id);
              }}
              className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded text-xs font-bold border min-h-[36px] ${
                section === s.id
                  ? 'bg-amber-900/60 border-amber-500 text-amber-200'
                  : 'bg-slate-900/70 border-slate-700 text-slate-400 hover:text-white'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="overflow-y-auto px-4 py-4 text-[13px] leading-relaxed">
          {section === 'intro' && (
            <>
              <H>故事</H>
              <p>
                艾斯塔城的百年蒸汽祭上，發明家薇洛的「星門羅盤」與一枚神秘的沙漏墜飾產生共鳴，撕開了時空裂隙。
                凱恩與夥伴們被捲入五個時代，而在時間的盡頭，「噬時虛核」正一點一點吞噬所有歷史。
              </p>
              <H>你的目標</H>
              <ul className="list-disc pl-5 space-y-1">
                <li>穿梭五大時代：原始時代 → 中世紀王國 → 百年蒸汽祭 → 機械廢土／穹頂綠洲 → 時砂之庭。</li>
                <li>在過去的時代做出選擇（播種、封印、救援、修復），讓未來跟著改變——這就是「蝴蝶效應」。</li>
                <li>打倒各時代首領、累積等級，最後在時砂之庭擊敗噬時虛核，拯救時間線。</li>
                <li>你在過去完成了哪些因果，會決定最後看到哪個結局。</li>
              </ul>
              <H>3D 版</H>
              <p>
                這是《因果迴廊》的 3D 版：戰鬥時可以看到六位夥伴與敵人的 3D 模樣，攻擊時角色會衝上前揮砍、射擊或施法，合體技有專屬的光柱演出。
                五個時代各有自己的戰場：火山與岩漿、教堂石柱、百年祭廣場、雨中的廢土、星空下的時砂之庭。
              </p>
              <H>存檔</H>
              <p>隊伍、道具、所在時代與劇情進度都會自動存在這台裝置的瀏覽器裡；右上角的 ↺ 可以清除存檔重新開始。</p>
            </>
          )}

          {section === 'screens' && (
            <>
              <H>頂部五個畫面</H>
              <ul className="list-disc pl-5 space-y-1.5">
                <li><b className="text-white">序章文字因果（3D 劇情舞台）</b>：角色會站在當時的場景裡，誰說話鏡頭就拉近誰，並配上說話動作。台詞會一個字一個字出現，點一下對話框就能直接看完。選項旁的標記：🦋 改寫因果（會先播一段「未來幻視」，看見未來因此改變的樣子）、🌀 穿越（時流扭曲）、⚔️ 戰鬥。</li>
                <li><b className="text-white">五大時代地圖（3D）</b>：在 3D 場景裡帶著隊伍走動。點地面就走過去；點地標（或下方的地標按鈕）會走到地標前，再按說明卡上的按鈕探索、改寫因果或挑戰首領。上方的時代列可以「穿越時空」，會出現沙漏之力的時流扭曲。</li>
                <li><b className="text-white">ATB 即時戰鬥</b>：沒有在戰鬥時點它，會和當下時代的小怪打一場遭遇戰，可用來練等級。</li>
                <li><b className="text-white">因果蝴蝶矩陣</b>：查看五項因果是否已改寫、帶來哪些加成，以及已解鎖的結局。</li>
                <li><b className="text-white">隊伍與合體技</b>：從六位夥伴中選出最多三人上場，並查看各組合可用的合體技。</li>
              </ul>
              <p className="mt-2 text-slate-400">手機上這五個分頁在標題下方的第二排，可以左右滑動。</p>
              <H>地標的種類（看名牌）</H>
              <ul className="list-disc pl-5 space-y-1">
                <li><span className="text-amber-300">🦋 金色名牌（蝴蝶節點）</span>：改寫歷史的因果節點，觸發後地標會改變外觀（例如火山口長出樹苗），未來也會跟著變。</li>
                <li><span className="text-rose-300">⚔️ 紅色名牌（時代強敵）</span>：首領戰，打倒後也會觸發因果。</li>
                <li>💬 藍色名牌：對話或探索，例如時砂之庭的「星燈」能完全回復全隊。</li>
                <li>名牌上出現 <span className="text-emerald-300">✓</span> 代表這裡的因果已經改寫。</li>
              </ul>
            </>
          )}

          {section === 'battle' && (
            <>
              <H>ATB 即時戰鬥怎麼打</H>
              <ul className="list-disc pl-5 space-y-1">
                <li>每位隊員和敵人都有 ATB 行動條，會隨時間自動累積；速度（SPD）越高累積越快。</li>
                <li>隊員的行動條滿了才能下指令：攻擊、特技（花 MP）、合體技、道具、防禦，或撤退。</li>
                <li>敵人的行動條也在跑，指令選太慢就會先挨打——想清楚但別拖太久。</li>
                <li>3D 戰場上，腳下有淡金色光圈的夥伴可以行動；亮金色光圈是正在下指令的人。</li>
                <li><b>快速操作</b>：直接點畫面裡的夥伴（或下方的狀態卡）就能切換成他的指令；點敵人＝立刻攻擊。</li>
                <li><b>⏳ 沙漏之力</b>：沙漏旅人能操控敵人的時間流速。指令區右上角可以切換「時流正常／時流遲緩（60%）／時流凝滯（35%）／時間靜止」，只有<b>敵人</b>會變慢，我方照常蓄力。「時間靜止」時，只要有夥伴在等指令，敵人的時間就完全停住，可以慢慢想。</li>
                <li>電腦鍵盤：1／2／3 選人、A 攻擊、S 特技、C 合體技、I 道具、D 防禦、Esc 返回。</li>
                <li><b>防禦</b>：提高防禦力並保留一部分行動條，適合在敵人行動條快滿、血量又偏低時使用。</li>
              </ul>
              <H>合體技（最強輸出）</H>
              <p>參與的夥伴都必須在隊伍中、還活著、行動條接近全滿，且 MP 足夠。</p>
              <ul className="list-disc pl-5 space-y-0.5 mt-1">
                <li>凱恩＋薇洛：灰燼旋風、極光十字斬</li>
                <li>凱恩＋瑟琳：霜紋斬</li>
                <li>薇洛＋瑟琳：冰炎雙重爆</li>
                <li>凱恩＋齒輪：齒輪螺旋衝</li>
                <li>凱恩＋烈娜：原始獸王霸碎</li>
                <li>凱恩＋薇洛＋瑟琳：三稜元素風暴（三人奧義）</li>
                <li>凱恩＋薇洛＋夜梟：沙漏新星（禁忌奧義，MP 消耗最大）</li>
              </ul>
              <H>勝負</H>
              <ul className="list-disc pl-5 space-y-1">
                <li>每贏一場，上場隊員全部升一級（HP、MP、攻擊、防禦、魔力都會成長）。</li>
                <li>全滅不會 Game Over：隊伍會以一半 HP 在時代地圖甦醒，可以再挑戰。</li>
                <li>道具：生命藥劑回 HP、乙太精華回 MP、鳳凰之羽讓倒下的夥伴復活。</li>
              </ul>
            </>
          )}

          {section === 'causality' && (
            <>
              <H>五項因果（過去 → 未來）</H>
              <ul className="list-disc pl-5 space-y-1.5">
                <li><b className="text-white">世界樹之種</b>（原始時代・創世巨火山口）→ 機械廢土化為穹頂綠洲；全體 HP 上限 +40，並可在綠洲取得聖劍【因果折光】。</li>
                <li><b className="text-white">龍騎士傳說</b>（原始時代・打倒熔岩霸龍）→ 全體暴擊率提升。</li>
                <li><b className="text-white">四百年的魔力沉澱</b>（中世紀・王城大殿加強寶庫封印）→ 受到的傷害降低 25%。</li>
                <li><b className="text-white">森林精靈的感恩</b>（中世紀・迷霧森林，或打倒偽裝主教千針蟲）→ 合體技威力 +30%。</li>
                <li><b className="text-white">深層地熱逆向超導</b>（機械廢土・地熱超導中樞，或打倒工廠守衛核心）→ 戰鬥中每次行動自動回復 MP。</li>
              </ul>
              <H>四種結局</H>
              <ul className="list-disc pl-5 space-y-1.5">
                <li><b className="text-emerald-300">結局一：翠蔭綠洲與新世紀拂曉</b>——完成「世界樹之種」和「深層地熱逆向超導」，再打倒噬時虛核。</li>
                <li><b className="text-sky-300">結局二：時砂之庭的永恆守望者</b>——這兩項沒有都完成，就打倒噬時虛核。</li>
                <li><b className="text-orange-300">結局三：巨獸統治的大地</b>——還沒打倒原始時代的熔岩霸龍，就去挑戰噬時虛核並全軍覆沒（撤退不算）。隊伍會在星燈旁甦醒，可以繼續冒險。</li>
                <li><b className="text-pink-300">結局四：穿梭星空的重逢</b>——六位夥伴每人都至少打贏過一場戰鬥，五項因果完成至少四項，再打倒噬時虛核。可以和結局一或二同時達成。</li>
              </ul>
              <p className="mt-2 text-slate-400">
                每個結局達成時，會先播一段 3D 結局動畫（右上角可以「略過」），再接結局的文字劇情。已達成的結局可以到「因果蝴蝶矩陣」最下方的結局畫卷，按「▶ 重看結局動畫」隨時再看一次。
              </p>
              <p className="text-slate-400">
                結局畫卷也會顯示每個結局目前的進度。已達成的結局不會因為按 ↺ 重新開始而消失，可以一輪一輪收集。
              </p>
            </>
          )}

          {section === 'tips' && (
            <>
              <H>建議路線（第一次玩）</H>
              <ol className="list-decimal pl-5 space-y-1.5">
                <li>在百年蒸汽祭看完序章，到「隊伍與合體技」排好隊伍。前期推薦 <b>凱恩＋薇洛＋瑟琳</b>：三人兩兩都有合體技，還能放三人奧義。</li>
                <li>前往<b>原始時代</b>：先在火山口播下世界樹之種（HP 上限 +40，後面最需要），再挑戰熔岩霸龍（HP 580）。</li>
                <li>前往<b>中世紀王國</b>：到王城大殿加強寶庫封印（傷害 −25%），再打大教堂的千針蟲（HP 650），一併解救森林精靈（合體技 +30%）。</li>
                <li>前往<b>機械廢土</b>：此時已是綠洲，先到廢墟中心拔出聖劍【因果折光】（凱恩攻擊大增），再打工廠守衛核心（HP 800）並修復地熱中樞。</li>
                <li>最後到<b>時砂之庭</b>：先在星燈前完全回復，再挑戰噬時虛核（HP 1500）。</li>
              </ol>
              <H>小技巧</H>
              <ul className="list-disc pl-5 space-y-1">
                <li>首領打不贏時，先用「ATB 即時戰鬥」打幾場遭遇戰；每贏一場全隊升一級，很快就會變強。</li>
                <li>合體技的傷害遠高於普通攻擊，MP 盡量留給合體技；MP 不夠時用乙太精華補。</li>
                <li>噬時虛核會放全體大招，血量低於一半時先防禦或補血，不要硬拚。</li>
                <li>中後期可以換上齒輪（凱恩＋齒輪）或夜梟（沙漏新星），嘗試不同組合。</li>
                <li>想收集結局四：記得讓烈娜、齒輪、夜梟也各上場打贏一場（打遭遇戰就算）。</li>
                <li>想收集結局三：在打倒熔岩霸龍之前，先到時砂之庭挑戰噬時虛核看看——輸了反而會看到這個結局。</li>
              </ul>
            </>
          )}

          {section === 'music' && (
            <>
              <H>背景音樂（作者原創 6 首）</H>
              <ul className="list-disc pl-5 space-y-0.5">
                <li>主題曲：Where The Pendulum Rests</li>
                <li>1. 原始時代：Survival of the Last</li>
                <li>2. 中世紀王國：The Sun Over Astar</li>
                <li>3. 百年蒸汽祭：Beneath the Copper Sky</li>
                <li>4. 機械廢土／穹頂綠洲：穹頂下的最後一滴雨</li>
                <li>5. 時砂之庭：Gardens of the Timeless</li>
              </ul>
              <H>播放方式（頂部 🎵「音樂」按鈕）</H>
              <ul className="list-disc pl-5 space-y-1">
                <li><b>主題曲＋時代曲</b>（預設）：平時播放主題曲；進入「五大時代地圖」或戰鬥時，換成所在時代的音樂。</li>
                <li><b>只放主題曲</b>：全程播放 Where The Pendulum Rests。</li>
                <li><b>只放時代曲</b>：全程播放所在時代的音樂，穿越時代就跟著換曲。</li>
                <li><b>關閉音樂</b>：只保留音效。</li>
              </ul>
              <p className="mt-2 text-slate-400">
                選擇與音量會被記住（3D 版與 2D 版的設定與存檔分開保存）。瀏覽器規定要先點一下畫面音樂才會開始；切到別的分頁會自動暫停。
                右上角的喇叭鈕是「全部靜音」，會同時關掉音效與音樂。
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
