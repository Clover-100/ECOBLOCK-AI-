import React, { useState } from 'react';
import {
  BIOME_CONFIGS,
  BLOCKS,
  DIFFICULTY_CONFIGS,
  getEffectiveRules,
  HIDDEN_QUESTS,
  WEATHER_POWERS,
} from '../data/biomes';
import {
  AnimalCategory,
  BlockType,
  PersistentArchive,
  WeatherPowerId,
  WorldState,
} from '../types/game';
import { countWorldEntities } from '../engine/simulation';
import {
  AlertTriangle,
  Award,
  Bug,
  CheckCircle2,
  CloudRain,
  Droplets,
  Eye,
  Flame,
  Footprints,
  Lock,
  PawPrint,
  Snowflake,
  Sprout,
  Sun,
  Thermometer,
  Waves,
  Wind,
} from 'lucide-react';

interface ControlDeckProps {
  world: WorldState;
  archive: PersistentArchive;
  selectedTool: BlockType | 'inspect';
  onSelectTool: (tool: BlockType | 'inspect') => void;
  onUseWeather: (id: WeatherPowerId) => void;
  onIntroduceAnimal: (cat: AnimalCategory) => void;
  showMoistureOverlay: boolean;
  onToggleMoistureOverlay: () => void;
}

type DeckTab = 'blocks' | 'powers' | 'quests';

export const ControlDeck: React.FC<ControlDeckProps> = ({
  world,
  archive,
  selectedTool,
  onSelectTool,
  onUseWeather,
  onIntroduceAnimal,
  showMoistureOverlay,
  onToggleMoistureOverlay,
}) => {
  const [activeTab, setActiveTab] = useState<DeckTab>('blocks');
  const cfg = BIOME_CONFIGS[world.biome];
  const diffCfg = DIFFICULTY_CONFIGS[world.difficulty];
  const rules = getEffectiveRules(world.biome, world.difficulty);
  const counts = countWorldEntities(world);

  const availableBlocks = Object.values(BLOCKS).filter((b) => {
    if (b.id === 'empty') return false;
    if (!b.biomes.includes(world.biome)) return false;
    if (b.isHiddenUnlock && !archive.unlockedBlocks.includes(b.id)) return false;
    return true;
  });

  const lockedForBiome = Object.values(BLOCKS).filter(
    (b) => b.isHiddenUnlock && b.unlockBiome === world.biome && !archive.unlockedBlocks.includes(b.id)
  );

  const requiredAlive =
    counts.herbivores > 0 &&
    counts.carnivores > 0 &&
    (world.biome !== 'forest' || counts.insects > 0);
  const tb = cfg.targetBalance;
  const populationBalanced =
    counts.herbivores >= tb.herbivoreMin &&
    counts.herbivores <= tb.herbivoreMax &&
    counts.carnivores >= tb.carnivoreMin &&
    counts.carnivores <= tb.carnivoreMax &&
    (world.biome !== 'forest' ||
      (counts.insects >= (tb.insectMin ?? 0) && counts.insects <= (tb.insectMax ?? 99)));

  const tempOk = world.env.temperature >= rules.tempMin && world.env.temperature <= rules.tempMax;
  const humOk = world.env.humidity >= rules.humidityMin && world.env.humidity <= rules.humidityMax;
  const thirdOk =
    !diffCfg.useThirdMetricRule ||
    (world.env.thirdMetric >= rules.thirdMin && world.env.thirdMetric <= rules.thirdMax);

  const weatherIcon = (id: WeatherPowerId) => {
    switch (id) {
      case 'rain':
        return <CloudRain className="w-4 h-4 text-sky-600" />;
      case 'snow':
        return <Snowflake className="w-4 h-4 text-cyan-600" />;
      case 'sun':
        return <Sun className="w-4 h-4 text-amber-500" />;
      case 'sandstorm':
        return <Wind className="w-4 h-4 text-amber-600" />;
      case 'ocean_current':
        return <Waves className="w-4 h-4 text-sky-600" />;
      case 'plankton_bloom':
        return <Sprout className="w-4 h-4 text-emerald-600" />;
    }
  };

  return (
    <aside className="flex flex-col gap-3 w-full">
      {/* 1. Compact Environment Summary */}
      <section className="rounded-2xl bg-white border border-slate-200 shadow-xs p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-display font-bold text-slate-900">환경 기준 현황</h2>
            <span className="text-[11px] font-semibold text-slate-500">
              {diffCfg.label} · {diffCfg.useThirdMetricRule ? '3기준' : '2기준'}
            </span>
          </div>
          {world.env.identityDriftDays > 0 ? (
            <span className="flex items-center gap-1 text-xs font-semibold text-amber-700 font-mono-num">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              이탈 {world.env.identityDriftDays}/{diffCfg.driftLimitDays}일
            </span>
          ) : (
            <span className="text-xs font-medium text-slate-500">
              {world.env.activeWeather ? `기상: ${world.env.activeWeather.name}` : '기상 평온'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-0.5">
            <div className="flex items-center gap-1 text-[11px] font-medium text-slate-600">
              <Thermometer className="w-3.5 h-3.5 text-rose-600" />
              <span>온도</span>
            </div>
            <p className="text-base font-mono-num font-bold text-slate-950">
              {world.env.temperature.toFixed(1)}°C
            </p>
            {diffCfg.showCriteria ? (
              <p className={`text-[11px] font-mono-num font-semibold ${tempOk ? 'text-emerald-700' : 'text-rose-600'}`}>
                {rules.tempMin}~{rules.tempMax}°C · {tempOk ? '적정' : '이탈'}
              </p>
            ) : (
              <p className="text-[11px] text-slate-400">비공개</p>
            )}
          </div>

          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-0.5">
            <div className="flex items-center gap-1 text-[11px] font-medium text-slate-600">
              <Droplets className="w-3.5 h-3.5 text-sky-600" />
              <span>습도</span>
            </div>
            <p className="text-base font-mono-num font-bold text-slate-950">
              {world.env.humidity.toFixed(1)}%
            </p>
            {diffCfg.showCriteria ? (
              <p className={`text-[11px] font-mono-num font-semibold ${humOk ? 'text-emerald-700' : 'text-rose-600'}`}>
                {rules.humidityMin}~{rules.humidityMax}% · {humOk ? '적정' : '이탈'}
              </p>
            ) : (
              <p className="text-[11px] text-slate-400">비공개</p>
            )}
          </div>

          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-0.5">
            <div className="flex items-center gap-1 text-[11px] font-medium text-slate-600">
              <Flame className="w-3.5 h-3.5 text-amber-600" />
              <span className="truncate">{cfg.thirdMetricName}</span>
            </div>
            <p className="text-base font-mono-num font-bold text-slate-950">
              {world.env.thirdMetric.toFixed(1)}
              {cfg.thirdMetricUnit}
            </p>
            {!diffCfg.useThirdMetricRule ? (
              <p className="text-[11px] font-medium text-slate-500">초보 참고용</p>
            ) : diffCfg.showCriteria ? (
              <p className={`text-[11px] font-mono-num font-semibold ${thirdOk ? 'text-emerald-700' : 'text-rose-600'}`}>
                {rules.thirdMin}~{rules.thirdMax}% · {thirdOk ? '적정' : '이탈'}
              </p>
            ) : (
              <p className="text-[11px] text-slate-400">비공개</p>
            )}
          </div>
        </div>

        {world.biome === 'ocean' && !diffCfg.simplifyPlankton && (
          <div className="flex items-center justify-between text-xs pt-0.5 text-slate-700 font-medium">
            <span>플랑크톤 밀도 (초식 먹이)</span>
            <span className="font-mono-num font-bold text-emerald-700">
              {Math.round(world.env.planktonLevel)}%
            </span>
          </div>
        )}
      </section>

      {/* 2. Organism Population & Victory Criteria Checklist */}
      <section className="rounded-2xl bg-white border border-slate-200 shadow-xs p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-display font-bold text-slate-900">생물 현황 및 자립 조건</h2>
          <span className="text-xs font-mono-num font-semibold text-slate-600">
            식물 {counts.plants}블록
          </span>
        </div>

        <div className={`grid gap-2 ${world.biome === 'forest' ? 'grid-cols-3' : 'grid-cols-2'}`}>
          <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Footprints className="w-3.5 h-3.5 text-emerald-600" />
              <span className="text-xs font-medium text-slate-700">초식</span>
            </div>
            <span className="text-sm font-mono-num font-bold text-slate-950">
              {counts.herbivores}
            </span>
          </div>

          <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <PawPrint className="w-3.5 h-3.5 text-amber-600" />
              <span className="text-xs font-medium text-slate-700">육식</span>
            </div>
            <span className="text-sm font-mono-num font-bold text-slate-950">
              {counts.carnivores}
            </span>
          </div>

          {world.biome === 'forest' && (
            <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Bug className="w-3.5 h-3.5 text-lime-600" />
                <span className="text-xs font-medium text-slate-700">곤충</span>
              </div>
              <span className="text-sm font-mono-num font-bold text-slate-950">
                {counts.insects}
              </span>
            </div>
          )}
        </div>

        <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-x-2 gap-y-1.5 text-[11px]">
          <div className="flex items-center gap-1.5">
            <CheckCircle2
              className={`w-3.5 h-3.5 shrink-0 ${
                !world.env.isIdentityOutOfBounds ? 'text-emerald-600' : 'text-slate-300'
              }`}
            />
            <span className={!world.env.isIdentityOutOfBounds ? 'text-slate-900 font-medium' : 'text-slate-400'}>
              {cfg.name} 정체성 유지
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2
              className={`w-3.5 h-3.5 shrink-0 ${
                requiredAlive ? 'text-emerald-600' : 'text-slate-300'
              }`}
            />
            <span className={requiredAlive ? 'text-slate-900 font-medium' : 'text-slate-400'}>
              필수 생물군 생존
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2
              className={`w-3.5 h-3.5 shrink-0 ${
                populationBalanced ? 'text-emerald-600' : 'text-slate-300'
              }`}
            />
            <span className={populationBalanced ? 'text-slate-900 font-medium' : 'text-slate-400'}>
              개체수 균형 ({world.balanceStreakDays}/{diffCfg.balanceStreakTarget}일)
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2
              className={`w-3.5 h-3.5 shrink-0 ${
                world.handsOffDays >= diffCfg.handsOffTarget ? 'text-emerald-600' : 'text-slate-300'
              }`}
            />
            <span className={world.handsOffDays >= diffCfg.handsOffTarget ? 'text-slate-900 font-medium' : 'text-slate-400'}>
              무개입 ({world.handsOffDays}/{diffCfg.handsOffTarget}일)
            </span>
          </div>
        </div>
        <p className="text-[11px] text-slate-500 pt-1">
          실패 조건: 환경 기준 {diffCfg.driftLimitDays}일 연속 이탈 또는 모든 동물 멸종
        </p>
      </section>

      {/* 3. Admin Tools Segmented Tabs */}
      <section className="rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col overflow-hidden">
        <div className="grid grid-cols-3 p-1 bg-slate-100 border-b border-slate-200">
          <button
            onClick={() => setActiveTab('blocks')}
            className={`py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'blocks'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            블록 배치
          </button>
          <button
            onClick={() => setActiveTab('powers')}
            className={`py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'powers'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            생물 · 기상
          </button>
          <button
            onClick={() => setActiveTab('quests')}
            className={`py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'quests'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            퀘스트 · 일지
          </button>
        </div>

        <div className="p-3.5 space-y-3 max-h-[290px] overflow-y-auto">
          {activeTab === 'blocks' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <button
                  onClick={() => onSelectTool('inspect')}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    selectedTool === 'inspect'
                      ? 'bg-sky-50 border-sky-500 text-sky-800'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>관찰 (무개입)</span>
                </button>

                <button
                  onClick={onToggleMoistureOverlay}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    showMoistureOverlay
                      ? 'bg-sky-50 border-sky-500 text-sky-800'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  수분 분포 보기
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {availableBlocks.map((b) => {
                  const active = selectedTool === b.id;
                  return (
                    <button
                      key={b.id}
                      onClick={() => onSelectTool(b.id)}
                      className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer flex items-start gap-2 ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                          : 'bg-slate-50 border-slate-200 text-slate-900 hover:border-slate-300'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-sm shrink-0 mt-0.5 border border-black/15"
                        style={{
                          backgroundColor: b.topColor,
                          boxShadow: `inset 0 -3px 0 ${b.sideColor}`,
                        }}
                      />
                      <div className="min-w-0">
                        <p className={`text-xs font-bold truncate ${active ? 'text-white' : 'text-slate-900'}`}>
                          {b.name}
                        </p>
                        <p className={`text-[11px] line-clamp-1 ${active ? 'text-slate-300' : 'text-slate-600'}`}>
                          {b.shortDesc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {lockedForBiome.length > 0 && (
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span className="flex items-center gap-1 font-medium">
                    <Lock className="w-3 h-3" />
                    히든 미해금 {lockedForBiome.length}종
                  </span>
                  <span>히든 퀘스트로 해금</span>
                </div>
              )}
            </>
          )}

          {activeTab === 'powers' && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-900">생물 도입 (1회 5마리)</span>
                  <span className="text-[11px] text-slate-500">번식: 초식 2일 · 육식 6일(2마리→1)</span>
                </div>

                <div className="grid grid-cols-1 gap-1.5">
                  <button
                    onClick={() => onIntroduceAnimal('herbivore')}
                    disabled={world.charges.introduceHerbivore <= 0}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed border border-slate-200 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-left">
                      <Footprints className="w-4 h-4 text-emerald-600" />
                      <span className="text-xs font-bold text-slate-900">
                        {world.biome === 'ocean' ? '바다거북 (초식) +5' : '양 · 사슴 (초식) +5'}
                      </span>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-emerald-700">
                      {world.charges.introduceHerbivore}회
                    </span>
                  </button>

                  <button
                    onClick={() => onIntroduceAnimal('carnivore')}
                    disabled={world.charges.introduceCarnivore <= 0}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed border border-slate-200 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-left">
                      <PawPrint className="w-4 h-4 text-amber-600" />
                      <span className="text-xs font-bold text-slate-900">
                        {world.biome === 'ocean' ? '상어 (육식) +5' : '호랑이 (육식) +5'}
                      </span>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-amber-700">
                      {world.charges.introduceCarnivore}회
                    </span>
                  </button>

                  {world.biome === 'forest' && (
                    <button
                      onClick={() => onIntroduceAnimal('insect')}
                      disabled={world.charges.introduceInsect <= 0}
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed border border-slate-200 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2 text-left">
                        <Bug className="w-4 h-4 text-lime-600" />
                        <span className="text-xs font-bold text-slate-900">숲 곤충 군집 +5</span>
                      </div>
                      <span className="font-mono-num text-xs font-bold text-lime-700">
                        {world.charges.introduceInsect}회
                      </span>
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                <p className="text-xs font-bold text-slate-900">기상 · 생태계 전용 권한</p>
                <div className="grid grid-cols-1 gap-1.5">
                  {cfg.allowedWeather
                    .filter((wId) => !(diffCfg.simplifyPlankton && wId === 'plankton_bloom'))
                    .map((wId) => {
                      const info = WEATHER_POWERS[wId];
                      const isDesertRain = world.biome === 'desert' && wId === 'rain';
                      const disabled = isDesertRain && world.charges.rainDailyRemaining <= 0;

                      return (
                        <button
                          key={wId}
                          onClick={() => onUseWeather(wId)}
                          disabled={disabled}
                          className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed border border-slate-200 transition-colors cursor-pointer text-left"
                        >
                          <div className="flex items-center gap-2">
                            {weatherIcon(wId)}
                            <div>
                              <p className="text-xs font-bold text-slate-900">{info.name}</p>
                              <p className="text-[11px] text-slate-500">{info.effectSummary}</p>
                            </div>
                          </div>
                          <span className="text-[11px] font-mono-num font-semibold text-slate-700 shrink-0">
                            {isDesertRain
                              ? `오늘 ${world.charges.rainDailyRemaining}회`
                              : '사용'}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'quests' && (
            <div className="space-y-3">
              <div className="space-y-2">
                {world.quests.map((q) => {
                  const pct = Math.min(100, Math.round((q.current / q.target) * 100));
                  return (
                    <div
                      key={q.id}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">{q.title}</span>
                        <span
                          className={`text-[11px] font-mono-num font-semibold ${
                            q.completed ? 'text-emerald-700' : 'text-slate-600'
                          }`}
                        >
                          {q.completed ? '완료됨' : `${q.current} / ${q.target}`}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600">{q.description}</p>
                      <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            q.completed ? 'bg-emerald-600' : 'bg-sky-600'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900 flex items-center gap-1">
                    <Award className="w-3.5 h-3.5 text-amber-600" />
                    히든 퀘스트 ({archive.completedHiddenQuests.length}/{HIDDEN_QUESTS.length})
                  </span>
                  <span className="text-[11px] font-mono-num text-slate-500">
                    번식 {world.birthCount} · 포식 {world.predationCount}
                  </span>
                </div>
                <div className="space-y-1 text-xs">
                  {world.events.slice(0, 4).map((ev) => (
                    <div key={ev.id} className="flex items-baseline gap-2">
                      <span className="font-mono-num text-[11px] text-slate-400 shrink-0">
                        D{ev.day}
                      </span>
                      <span
                        className={
                          ev.tone === 'good'
                            ? 'text-emerald-700 font-medium'
                            : ev.tone === 'warn'
                            ? 'text-amber-700 font-medium'
                            : 'text-slate-700'
                        }
                      >
                        {ev.text}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </aside>
  );
};
