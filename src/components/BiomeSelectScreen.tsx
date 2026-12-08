import React from 'react';
import { BIOME_CONFIGS, BLOCKS, DIFFICULTY_CONFIGS, HIDDEN_QUESTS } from '../data/biomes';
import { BiomeId, DifficultyMode, PersistentArchive } from '../types/game';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Compass,
  GraduationCap,
  Layers,
  ShieldCheck,
  Trophy,
} from 'lucide-react';

interface BiomeSelectScreenProps {
  archive: PersistentArchive;
  selectedDifficulty: DifficultyMode;
  onSelectDifficulty: (mode: DifficultyMode) => void;
  onSelectBiome: (biome: BiomeId) => void;
  onOpenRecords: () => void;
  onOpenTutorial: () => void;
}

export const BiomeSelectScreen: React.FC<BiomeSelectScreenProps> = ({
  archive,
  selectedDifficulty,
  onSelectDifficulty,
  onSelectBiome,
  onOpenRecords,
  onOpenTutorial,
}) => {
  const biomes: BiomeId[] = ['desert', 'ocean', 'forest'];
  const modes: DifficultyMode[] = ['beginner', 'intermediate', 'expert'];

  return (
    <div className="min-h-screen bg-[#F3F5F8] text-slate-900 flex flex-col">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-8 px-6 md:px-8 py-4 bg-white border-b border-slate-200">
        <span className="text-lg font-display font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0">
          에코블록
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm text-slate-600">
          <button
            onClick={onOpenTutorial}
            className="text-sky-700 hover:text-sky-900 font-semibold hover:underline cursor-pointer whitespace-nowrap shrink-0"
          >
            튜토리얼
          </button>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="whitespace-nowrap shrink-0">
            누적 기록 <strong className="font-mono-num text-slate-900">{archive.records.length}</strong>건
          </span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="whitespace-nowrap shrink-0">
            해금 블록 <strong className="font-mono-num text-slate-900">{archive.unlockedBlocks.length}</strong>/9
          </span>
        </nav>
        <button
          onClick={onOpenRecords}
          className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5 text-slate-700" />
          <span>관측 기록실</span>
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8 flex flex-col justify-center gap-7">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold text-emerald-700 tracking-wide">
              창조주의 시선 · 생태계 복원 프로젝트
            </p>
            <h1 className="text-3xl md:text-4xl font-display font-bold text-slate-950 leading-tight text-balance">
              무너진 블록 세계를 빚고, 개입 없이 스스로 숨 쉬는 생태계를 완성하세요
            </h1>
            <p className="text-sm md:text-base text-slate-600 leading-relaxed">
              10×10 블록 세계에서 온도·습도·토양 조건을 조율해 난이도별 목표 일수(30일~100일) 동안 스스로 순환하는 생태계를 만드세요.
            </p>
          </div>
          <button
            onClick={onOpenTutorial}
            className="flex items-center gap-3 px-6 py-4 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white shadow-md hover:shadow-lg transition-all cursor-pointer whitespace-nowrap shrink-0 self-start md:self-auto"
          >
            <GraduationCap className="w-6 h-6 shrink-0" />
            <div className="text-left">
              <p className="text-base font-display font-bold leading-tight">튜토리얼 해보기</p>
              <p className="text-xs text-sky-100 font-medium">5×5 미니게임으로 기본 규칙 익히기</p>
            </div>
            <ArrowRight className="w-4 h-4 ml-1 shrink-0" />
          </button>
        </div>

        {/* Clear Goal & Game Over Summary */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="p-4 rounded-xl bg-white border border-slate-200 flex items-start gap-3">
            <Trophy className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-slate-900">어떻게 하면 클리어하나요?</p>
              <p className="text-slate-600 leading-relaxed">
                물·식물·기상 권한으로 온도·습도·토양을 생태계 기준 안에 맞춘 뒤, 초식·육식(숲은 곤충 포함)을 배치해 개입 없이 목표 일수(초보 30일 · 중수 60일 · 고수 100일)를 버티면 승리합니다.
              </p>
            </div>
          </div>
          <div className="p-4 rounded-xl bg-white border border-slate-200 flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-slate-900">어떻게 하면 게임 오버되나요?</p>
              <p className="text-slate-600 leading-relaxed">
                환경 기준을 며칠 연속 벗어나 다른 생태계로 변질되거나, 세계에 있던 모든 동물이 멸종하면 실패합니다. 실패해도 기록과 해금 블록은 그대로 남습니다.
              </p>
            </div>
          </div>
        </section>

        {/* Difficulty Mode Selector (초보 / 중수 / 고수) */}
        <section className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <ShieldCheck className="w-4 h-4 text-sky-600" />
            <span>난이도 모드 선택</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {modes.map((mId) => {
              const cfg = DIFFICULTY_CONFIGS[mId];
              const active = selectedDifficulty === mId;
              return (
                <button
                  key={mId}
                  onClick={() => onSelectDifficulty(mId)}
                  className={`text-left p-4 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'bg-white text-slate-900 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-display font-bold">{cfg.label}</span>
                    <span
                      className={`text-[11px] font-semibold font-mono-num ${
                        active ? 'text-sky-300' : 'text-slate-500'
                      }`}
                    >
                      {cfg.badgeText}
                    </span>
                  </div>
                  <p className={`text-xs leading-relaxed ${active ? 'text-slate-300' : 'text-slate-600'}`}>
                    {cfg.description}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3 Biome Selection Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {biomes.map((bId) => {
            const cfg = BIOME_CONFIGS[bId];
            const unlockedCount = cfg.hiddenUnlockPool.filter((b) =>
              archive.unlockedBlocks.includes(b)
            ).length;

            return (
              <div
                key={bId}
                className="group flex flex-col rounded-2xl overflow-hidden bg-white border border-slate-200 shadow-sm hover:shadow-md hover:border-slate-300 transition-all"
              >
                <div className="relative h-48 bg-slate-200 overflow-hidden">
                  <img
                    src={cfg.imagePath}
                    alt={`${cfg.name} 블록 생태계 디오라마`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-5">
                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="text-xl font-display font-bold text-slate-950">{cfg.name}</h2>
                      <span className="text-xs text-slate-500 font-mono-num font-medium">
                        특수 해금 {unlockedCount}/{cfg.hiddenUnlockPool.length}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-slate-700">{cfg.subtitle}</p>
                    <p className="text-xs text-slate-600 leading-relaxed">{cfg.collapsedStory}</p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-col gap-3">
                    <div className="text-xs text-slate-500 flex items-center justify-between">
                      <span>특수 요소</span>
                      <span className="text-slate-800 font-semibold">
                        {bId === 'desert' && '모래 지형 · 강우 일일 제한'}
                        {bId === 'ocean' && '해수 순환 · 플랑크톤 · 해초'}
                        {bId === 'forest' && '다양한 수목 · 곤충 분류'}
                      </span>
                    </div>

                    <button
                      onClick={() => onSelectBiome(bId)}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-95 cursor-pointer whitespace-nowrap shadow-xs"
                      style={{ backgroundColor: cfg.accentHex }}
                    >
                      <span>
                        {cfg.name} 시작 ({DIFFICULTY_CONFIGS[selectedDifficulty].label})
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Concise Core Mechanics Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-5 border-t border-slate-200 text-xs text-slate-600">
          <div className="flex items-start gap-3">
            <Layers className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-slate-900 font-semibold mb-1">상하좌우 블록 상호작용</p>
              <p className="leading-relaxed">
                물 블록 상하좌우의 땅·모래는 수분 함량이 올라 식물이 더 잘 자랍니다. 중복 배치 시 새 블록으로 대체됩니다.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Compass className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-slate-900 font-semibold mb-1">미리 시뮬레이션 & 난이도</p>
              <p className="leading-relaxed">
                초보 모드에서는 적정 온습도·토양 기준이 공개되며, 중수·고수에서는 기록과 실험으로 기준을 찾아야 합니다.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <BookOpen className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-slate-900 font-semibold mb-1">
                히든 퀘스트 ({archive.completedHiddenQuests.length}/{HIDDEN_QUESTS.length})
              </p>
              <p className="leading-relaxed">
                조건이 비공개된 히든 퀘스트를 달성하면 게임 오버 후에도 영구 유지되는 특수 블록(
                {archive.unlockedBlocks.length > 0
                  ? archive.unlockedBlocks.map((b) => BLOCKS[b].name).slice(0, 3).join(', ')
                  : '대추야자, 산호초, 버섯 등'}
                )이 해금됩니다.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
