import React from 'react';
import { Volume2, VolumeX, Monitor, Sparkles, RotateCcw, BookOpen } from 'lucide-react';
import { MusicControl } from './MusicControl';
import { soundManager } from '../audio/soundManager';

export type ActiveTab = 'era_map' | 'battle' | 'causality' | 'party' | 'story';

interface TopNavProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  isBattleActive: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
  scanlinesEnabled: boolean;
  onToggleScanlines: () => void;
  onResetGame?: () => void;
  onOpenGuide?: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  activeTab,
  onTabChange,
  isBattleActive,
  isMuted,
  onToggleMute,
  scanlinesEnabled,
  onToggleScanlines,
  onResetGame,
  onOpenGuide,
}) => {
  const handleNav = (tab: ActiveTab) => {
    soundManager.playCursor();
    onTabChange(tab);
  };

  return (
    <header className="flex flex-wrap md:flex-nowrap items-center justify-between gap-y-2 px-4 sm:px-6 py-3 border-b border-blue-900/60 bg-slate-950/95 sticky top-0 z-50 backdrop-blur-md">
      {/* Zone 1: Single text element wordmark in display face */}
      <button
        onClick={() => handleNav('era_map')}
        className="shrink-0 whitespace-nowrap text-base sm:text-lg font-bold tracking-tight text-white hover:text-amber-300 transition-colors font-serif-cinzel flex items-center gap-2"
      >
        <span className="text-amber-400 font-pixel text-xs hidden lg:inline">HOURGLASS</span>
        <span>因果迴廊 3D：沙漏旅人</span>
      </button>

      {/* Zone 2: 4-6 clean text navigation links */}
      {/* 手機上分頁移到第二排並可左右滑動（原本在手機上完全隱藏，隊伍與戰鬥畫面進不去） */}
      <nav className="order-last md:order-none w-full md:w-auto min-w-0 flex items-center gap-5 overflow-x-auto pb-1 md:pb-0 text-xs sm:text-sm font-medium text-slate-400">
        <button
          onClick={() => handleNav('era_map')}
          className={`transition-colors hover:text-slate-100 whitespace-nowrap ${
            activeTab === 'era_map' ? 'text-amber-300 font-bold border-b-2 border-amber-400 pb-0.5' : ''
          }`}
        >
          五大時代地圖
        </button>

        <button
          onClick={() => handleNav('battle')}
          className={`transition-colors hover:text-slate-100 whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'battle' ? 'text-amber-300 font-bold border-b-2 border-amber-400 pb-0.5' : ''
          }`}
        >
          <span>ATB 即時戰鬥</span>
          {isBattleActive && (
            <span className="w-2 h-2 rounded-full bg-red-500 animate-ping inline-block" />
          )}
        </button>

        <button
          onClick={() => handleNav('causality')}
          className={`transition-colors hover:text-slate-100 whitespace-nowrap ${
            activeTab === 'causality' ? 'text-amber-300 font-bold border-b-2 border-amber-400 pb-0.5' : ''
          }`}
        >
          因果蝴蝶矩陣
        </button>

        <button
          onClick={() => handleNav('party')}
          className={`transition-colors hover:text-slate-100 whitespace-nowrap ${
            activeTab === 'party' ? 'text-amber-300 font-bold border-b-2 border-amber-400 pb-0.5' : ''
          }`}
        >
          隊伍與合體技
        </button>

        <button
          onClick={() => handleNav('story')}
          className={`transition-colors hover:text-slate-100 whitespace-nowrap ${
            activeTab === 'story' ? 'text-amber-300 font-bold border-b-2 border-amber-400 pb-0.5' : ''
          }`}
        >
          序章文字因果
        </button>
      </nav>

      {/* Zone 3: 1-2 primary actions */}
      <div className="flex items-center gap-2">
        {onOpenGuide && (
          <button
            onClick={() => {
              soundManager.playCursor();
              onOpenGuide();
            }}
            title="遊戲說明與玩法建議"
            aria-label="遊戲說明與玩法建議"
            className="p-2 rounded border text-xs transition-all flex items-center gap-1 bg-slate-900 border-slate-700 text-slate-300 hover:text-white"
          >
            <BookOpen className="w-4 h-4" />
            <span className="hidden sm:inline">說明</span>
          </button>
        )}
        <MusicControl />
        {onResetGame && (
          <button
            onClick={onResetGame}
            title="重新開始（清除存檔）"
            className="p-2 rounded border text-xs transition-all flex items-center gap-1 bg-slate-900 border-slate-700 text-slate-400 hover:text-white"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        )}
        <button
          onClick={onToggleScanlines}
          title={scanlinesEnabled ? '關閉 CRT 復古掃描線' : '開啟 CRT 復古掃描線'}
          className={`p-2 rounded border text-xs transition-all flex items-center gap-1 ${
            scanlinesEnabled
              ? 'bg-amber-950/80 border-amber-500 text-amber-300'
              : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
          }`}
        >
          <Monitor className="w-4 h-4" />
          <span className="hidden sm:inline font-mono">CRT</span>
        </button>

        <button
          onClick={onToggleMute}
          title={isMuted ? '取消全部靜音（音效與音樂）' : '全部靜音（音效與音樂）'}
          className={`p-2 rounded border text-xs transition-all flex items-center gap-1 ${
            !isMuted
              ? 'bg-blue-950/80 border-blue-500 text-cyan-300'
              : 'bg-slate-900 border-slate-700 text-slate-500 hover:text-white'
          }`}
        >
          {!isMuted ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          <span className="hidden sm:inline font-mono">{!isMuted ? 'SOUND' : 'MUTE'}</span>
        </button>
      </div>
    </header>
  );
};
