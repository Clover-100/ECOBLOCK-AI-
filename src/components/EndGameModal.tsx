import React from 'react';
import { BIOME_CONFIGS, BLOCKS } from '../data/biomes';
import { BlockType, WorldState } from '../types/game';
import { countWorldEntities } from '../engine/simulation';
import { Award, BookOpen, Eye, RotateCcw, Sparkles, Trophy, XCircle } from 'lucide-react';

interface EndGameModalProps {
  world: WorldState;
  newlyUnlockedBlocks: BlockType[];
  newlyCompletedHiddenQuests: string[];
  onContinueWatching?: () => void;
  onRetrySameBiome: () => void;
  onReturnToMenu: () => void;
  onOpenRecords: () => void;
}

export const EndGameModal: React.FC<EndGameModalProps> = ({
  world,
  newlyUnlockedBlocks,
  newlyCompletedHiddenQuests,
  onContinueWatching,
  onRetrySameBiome,
  onReturnToMenu,
  onOpenRecords,
}) => {
  const isVictory = world.lastOutcome === 'victory';
  const cfg = BIOME_CONFIGS[world.biome];
  const counts = countWorldEntities(world);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="p-6 space-y-5">
          <div className="flex items-start gap-4">
            <div
              className={`p-3 rounded-xl shrink-0 ${
                isVictory
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-rose-100 text-rose-700'
              }`}
            >
              {isVictory ? <Trophy className="w-7 h-7" /> : <XCircle className="w-7 h-7" />}
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-500">
                {cfg.name} 세계 · {world.day}일차 기록 저장됨
              </p>
              <h2 className="text-xl font-display font-bold text-slate-950">
                {isVictory ? '게임 완료! · 자립 생태계 완성' : '생태계 붕괴 · 게임 오버'}
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed">
                {world.lastCollapseReason}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
            <p className="text-xs font-bold text-slate-700">
              관측 기록실에 영구 저장된 종료 시점 수치
            </p>
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div>
                <span className="text-slate-500 block">온도</span>
                <span className="font-mono-num text-base font-bold text-slate-950">
                  {world.env.temperature.toFixed(1)}°C
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">습도</span>
                <span className="font-mono-num text-base font-bold text-slate-950">
                  {world.env.humidity.toFixed(1)}%
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">{cfg.thirdMetricName}</span>
                <span className="font-mono-num text-base font-bold text-slate-950">
                  {world.env.thirdMetric.toFixed(1)}%
                </span>
              </div>
            </div>
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600 font-mono-num">
              <span>최대 무개입 생존: {world.handsOffDays}일</span>
              <span>
                초식 {counts.herbivores} · 육식 {counts.carnivores} · 식물 {counts.plants}
              </span>
            </div>
          </div>

          {(newlyUnlockedBlocks.length > 0 || newlyCompletedHiddenQuests.length > 0) && (
            <div className="rounded-xl bg-amber-50 border border-amber-300 p-4 space-y-2">
              <p className="text-xs font-bold text-amber-800 flex items-center gap-1.5">
                <Award className="w-4 h-4" />
                <span>히든 업적 달성 및 신규 블록 영구 해금!</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {newlyUnlockedBlocks.map((bId) => (
                  <span
                    key={bId}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-amber-300 text-xs font-semibold text-slate-900"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>{BLOCKS[bId].name}</span>
                  </span>
                ))}
              </div>
              <p className="text-[11px] text-amber-800">
                해금된 블록은 다음 세계에서도 계속 사용할 수 있습니다.
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            {isVictory && onContinueWatching && (
              <button
                onClick={onContinueWatching}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white cursor-pointer shadow-xs"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>계속 지켜보기</span>
              </button>
            )}
            <button
              onClick={onOpenRecords}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 border border-slate-300 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>기록 분석하기</span>
            </button>
            <button
              onClick={onReturnToMenu}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 border border-slate-300 cursor-pointer"
            >
              게임 종료 (세계 선택)
            </button>
            <button
              onClick={onRetrySameBiome}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
              style={{ backgroundColor: cfg.accentHex }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{cfg.name} 다시 도전</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
