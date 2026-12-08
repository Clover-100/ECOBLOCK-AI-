import { useCallback, useEffect, useRef, useState } from 'react';
import { BIOME_CONFIGS, BLOCKS, DIFFICULTY_CONFIGS, getEffectiveRules } from './data/biomes';
import {
  applyWeatherPower,
  countWorldEntities,
  createCollapsedWorld,
  introduceAnimals,
  placeBlockOnGrid,
  stepEntities,
  stepOneDay,
} from './engine/simulation';
import {
  AnimalCategory,
  BiomeId,
  BlockType,
  DifficultyMode,
  GameScreen,
  PersistentArchive,
  RunRecord,
  WeatherPowerId,
  WorldState,
} from './types/game';
import {
  appendRunRecord,
  loadArchive,
  markHiddenQuestCompleted,
  markTutorialCompleted,
} from './utils/archive';
import { soundFX } from './utils/audio';
import { BiomeSelectScreen } from './components/BiomeSelectScreen';
import { WorldCanvas } from './components/WorldCanvas';
import { ControlDeck } from './components/ControlDeck';
import { SandboxModal } from './components/SandboxModal';
import { RecordsModal } from './components/RecordsModal';
import { EndGameModal } from './components/EndGameModal';
import { TutorialMiniGame } from './components/TutorialMiniGame';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Bug,
  CloudRain,
  Droplets,
  Eye,
  Flame,
  FlaskConical,
  Footprints,
  GraduationCap,
  Pause,
  PawPrint,
  Play,
  Power,
  Snowflake,
  Sprout,
  Sun,
  Thermometer,
  Volume2,
  VolumeX,
  Waves,
  Wind,
} from 'lucide-react';

const SPEED_OPTIONS = [
  { value: 0, label: '정지' },
  { value: 0.5, label: '0.5×' },
  { value: 1, label: '1×' },
  { value: 2, label: '2×' },
  { value: 5, label: '5×' },
  { value: 15, label: '15×' },
  { value: 30, label: '30×' },
];

const GAMEPLAY_TIPS = [
  "오른쪽 위의 화면에 있는 '정지' 버튼을 누르면 세계의 시간이 멈춥니다! 하지만 무개입 일수에는 포함되지 않습니다.",
  '물 블록 상하좌우에 땅이나 모래를 놓으면 수분 함량이 올라가 식물이 훨씬 잘 자랍니다.',
  '인공 강우를 사용하면 일정 기간 동안 풀과 식물이 더 진한 초록빛으로 생기를 되찾습니다.',
  '초식동물과 곤충은 2일마다 2마리당 1마리씩, 육식동물은 6일마다 2마리당 1마리씩 번식합니다.',
  '육식동물은 주기적으로 초식동물을 사냥하므로, 초식동물을 먼저 늘린 뒤 육식동물을 넣는 것이 안전합니다.',
  "'미리 시뮬레이션'을 열면 바깥 세계의 시간이 흐르지 않은 채 온습도와 개체수 변화를 실험할 수 있습니다.",
  "실패해도 '기록'에 마지막 온습도와 변화 그래프가 남아 다음 도전에서 적정 범위를 추리할 수 있습니다.",
];

export default function App() {
  const [archive, setArchive] = useState<PersistentArchive>(() => loadArchive());
  const [screen, setScreen] = useState<GameScreen>('TITLE_MENU');
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyMode>('beginner');
  const [world, setWorld] = useState<WorldState | null>(null);
  const worldRef = useRef<WorldState | null>(null);
  const [, setRenderTick] = useState(0);

  const [speed, setSpeed] = useState<number>(1);
  const [selectedTool, setSelectedTool] = useState<BlockType | 'inspect'>('water');
  const [showMoistureOverlay, setShowMoistureOverlay] = useState(false);
  const [muted, setMuted] = useState(false);

  const [sandboxOpen, setSandboxOpen] = useState(false);
  const [recordsOpen, setRecordsOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(() => !loadArchive().tutorialCompleted);
  const [loadingState, setLoadingState] = useState<{
    biomeName: string;
    tipIndex: number;
    progress: number;
  } | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [newlyUnlockedBlocks, setNewlyUnlockedBlocks] = useState<BlockType[]>([]);
  const [newlyCompletedHiddenQuests, setNewlyCompletedHiddenQuests] = useState<string[]>([]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = setTimeout(() => setToastMsg(null), 3200);
    return () => clearTimeout(timer);
  }, [toastMsg]);

  useEffect(() => {
    if (!loadingState) return;
    const timer = setInterval(() => {
      setLoadingState((prev) => {
        if (!prev) return null;
        if (prev.progress >= 100) return null;
        return { ...prev, progress: Math.min(100, prev.progress + 5) };
      });
    }, 85);
    return () => clearInterval(timer);
  }, [loadingState !== null]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [screen, tutorialOpen, loadingState !== null]);

  const startBiomeWorld = useCallback(
    (biome: BiomeId, modeOverride?: DifficultyMode) => {
      const mode = modeOverride ?? selectedDifficulty;
      const fresh = createCollapsedWorld(biome, mode);
      worldRef.current = fresh;
      setWorld(fresh);
      setArchive((prev) => markTutorialCompleted(prev));
      setSelectedTool(BIOME_CONFIGS[biome].baseTerrain);
      setSpeed(1);
      setNewlyUnlockedBlocks([]);
      setNewlyCompletedHiddenQuests([]);
      setLoadingState({
        biomeName: BIOME_CONFIGS[biome].name,
        tipIndex: Math.floor(Math.random() * GAMEPLAY_TIPS.length),
        progress: 0,
      });
      setScreen('PLAYING');
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    },
    [selectedDifficulty]
  );

  const handleEndGameToMenu = useCallback(() => {
    setSpeed(0);
    setScreen('TITLE_MENU');
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, []);

  const handleContinueWatching = useCallback(() => {
    const current = worldRef.current;
    if (current) {
      current.isEndlessWatch = true;
    }
    setScreen('PLAYING');
    showToast('자유 관전 모드입니다. 언제든 상단 "게임 종료" 버튼으로 마칠 수 있습니다.');
  }, [showToast]);

  const finalizeRun = useCallback(
    (finalWorld: WorldState, outcome: 'victory' | 'identity_lost' | 'extinction') => {
      const counts = countWorldEntities(finalWorld);
      const record: RunRecord = {
        id: `run_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        biome: finalWorld.biome,
        difficulty: finalWorld.difficulty,
        outcome,
        daysSurvived: finalWorld.day,
        handsOffDays: finalWorld.handsOffDays,
        collapseReason: finalWorld.lastCollapseReason ?? '',
        finalEnv: {
          temperature: finalWorld.env.temperature,
          humidity: finalWorld.env.humidity,
          thirdMetric: finalWorld.env.thirdMetric,
        },
        finalPop: {
          herbivores: counts.herbivores,
          carnivores: counts.carnivores,
          insects: counts.insects,
          plants: counts.plants,
        },
        history: finalWorld.history,
      };

      setArchive((prev) => {
        let updated = appendRunRecord(prev, record);

        if (outcome !== 'victory') {
          const hqRes = markHiddenQuestCompleted(updated, 'hq_first_collapse', finalWorld.biome);
          updated = hqRes.archive;
          if (hqRes.isNewQuest) {
            setNewlyCompletedHiddenQuests((q) => [...q, 'hq_first_collapse']);
            if (hqRes.newlyUnlockedBlock) {
              setNewlyUnlockedBlocks((b) => [...b, hqRes.newlyUnlockedBlock!]);
            }
          }
        }
        return updated;
      });

      if (outcome === 'victory') {
        soundFX.playQuestComplete();
        setScreen('VICTORY');
      } else {
        soundFX.playGameOver();
        setScreen('GAME_OVER');
      }
    },
    []
  );

  useEffect(() => {
    if (screen !== 'PLAYING' || sandboxOpen || recordsOpen || tutorialOpen || loadingState !== null || speed === 0) {
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();
    const SECONDS_PER_DAY_AT_1X = 4.5;

    const tick = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      const current = worldRef.current;
      if (!current) return;

      stepEntities(current, dt, Math.max(0.5, speed * 0.7));

      current.dayAccumulator += (dt * speed) / SECONDS_PER_DAY_AT_1X;
      let stepsThisFrame = 0;

      while (current.dayAccumulator >= 1 && stepsThisFrame < 5) {
        current.dayAccumulator -= 1;
        stepsThisFrame += 1;

        const prevCompleted = current.quests.filter((q) => q.completed).length;
        const res = stepOneDay(current);
        const nowCompleted = current.quests.filter((q) => q.completed).length;

        if (nowCompleted > prevCompleted) {
          soundFX.playQuestComplete();
          showToast('퀘스트 달성! 제한 권한 횟수가 무작위로 1회 회복되었습니다.');
        }

        if (res.newlyCompletedHiddenQuests.length > 0) {
          setArchive((prev) => {
            let next = prev;
            for (const hqId of res.newlyCompletedHiddenQuests) {
              const hqRes = markHiddenQuestCompleted(next, hqId, current.biome);
              next = hqRes.archive;
              if (hqRes.isNewQuest) {
                soundFX.playQuestComplete();
                setNewlyCompletedHiddenQuests((q) => [...q, hqId]);
                if (hqRes.newlyUnlockedBlock) {
                  setNewlyUnlockedBlocks((b) => [...b, hqRes.newlyUnlockedBlock!]);
                  showToast(
                    `히든 퀘스트 달성! 신규 블록 [${BLOCKS[hqRes.newlyUnlockedBlock].name}] 영구 해금!`
                  );
                } else {
                  showToast('히든 퀘스트를 달성했습니다!');
                }
              }
            }
            return next;
          });
        }

        if (res.outcome !== 'ongoing') {
          setRenderTick((n) => n + 1);
          finalizeRun(current, res.outcome);
          return;
        }
      }

      setRenderTick((n) => n + 1);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [screen, sandboxOpen, recordsOpen, tutorialOpen, loadingState !== null, speed, finalizeRun, showToast]);

  const handlePlaceBlock = useCallback(
    (x: number, y: number) => {
      const current = worldRef.current;
      if (!current || selectedTool === 'inspect') return;
      const changed = placeBlockOnGrid(current, x, y, selectedTool);
      if (changed) {
        soundFX.playBlockPlace(Math.floor(Math.random() * 4));
        setRenderTick((n) => n + 1);
      }
    },
    [selectedTool]
  );

  const handleUseWeather = useCallback(
    (wId: WeatherPowerId) => {
      const current = worldRef.current;
      if (!current) return;
      const res = applyWeatherPower(current, wId);
      if (res.ok) {
        soundFX.playPower();
      }
      showToast(res.message);
      setRenderTick((n) => n + 1);
    },
    [showToast]
  );

  const handleIntroduceAnimal = useCallback(
    (cat: AnimalCategory) => {
      const current = worldRef.current;
      if (!current) return;
      const res = introduceAnimals(current, cat);
      if (res.ok) {
        soundFX.playPower();
      }
      showToast(res.message);
      setRenderTick((n) => n + 1);
    },
    [showToast]
  );

  const toggleMute = () => {
    soundFX.muted = !muted;
    setMuted(!muted);
  };

  const finishTutorial = useCallback(() => {
    setArchive((prev) => markTutorialCompleted(prev));
    setTutorialOpen(false);
  }, []);

  if (tutorialOpen) {
    return <TutorialMiniGame onComplete={finishTutorial} onSkip={finishTutorial} />;
  }

  if (screen === 'TITLE_MENU' || !world) {
    return (
      <>
        <BiomeSelectScreen
          archive={archive}
          selectedDifficulty={selectedDifficulty}
          onSelectDifficulty={setSelectedDifficulty}
          onSelectBiome={(b) => startBiomeWorld(b)}
          onOpenRecords={() => setRecordsOpen(true)}
          onOpenTutorial={() => setTutorialOpen(true)}
        />
        {recordsOpen && (
          <RecordsModal archive={archive} onClose={() => setRecordsOpen(false)} />
        )}
      </>
    );
  }

  const cfg = BIOME_CONFIGS[world.biome];
  const diffCfg = DIFFICULTY_CONFIGS[world.difficulty];
  const rules = getEffectiveRules(world.biome, world.difficulty);
  const tempOk = world.env.temperature >= rules.tempMin && world.env.temperature <= rules.tempMax;
  const humOk = world.env.humidity >= rules.humidityMin && world.env.humidity <= rules.humidityMax;
  const thirdOk =
    !diffCfg.useThirdMetricRule ||
    (world.env.thirdMetric >= rules.thirdMin && world.env.thirdMetric <= rules.thirdMax);

  const quickBlocks = Object.values(BLOCKS).filter((b) => {
    if (b.id === 'empty') return false;
    if (!b.biomes.includes(world.biome)) return false;
    if (b.isHiddenUnlock && !archive.unlockedBlocks.includes(b.id)) return false;
    return true;
  });

  const quickWeatherIcon = (wId: WeatherPowerId) => {
    switch (wId) {
      case 'rain':
        return <CloudRain className="w-3.5 h-3.5 text-sky-600" />;
      case 'snow':
        return <Snowflake className="w-3.5 h-3.5 text-cyan-600" />;
      case 'sun':
        return <Sun className="w-3.5 h-3.5 text-amber-500" />;
      case 'sandstorm':
        return <Wind className="w-3.5 h-3.5 text-amber-600" />;
      case 'ocean_current':
        return <Waves className="w-3.5 h-3.5 text-sky-600" />;
      case 'plankton_bloom':
        return <Sprout className="w-3.5 h-3.5 text-emerald-600" />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F5F8] text-slate-900 flex flex-col">
      {/* Always-Sticky Top Header + Live Environment Telemetry Bar (never covers 10x10 canvas) */}
      <div className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200 shadow-xs">
        <header className="flex flex-wrap items-center justify-between gap-2 px-4 md:px-6 py-2 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <button
              onClick={handleEndGameToMenu}
              className="flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>세계 선택</span>
            </button>
            <span className="text-slate-300" aria-hidden="true">|</span>
            <div className="flex items-baseline gap-2">
              <h1 className="text-sm font-display font-bold text-slate-950 whitespace-nowrap">
                {cfg.name} ({diffCfg.label})
              </h1>
              <span className="text-xs font-mono-num font-bold text-slate-800 whitespace-nowrap">
                Day {world.day}
              </span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              {world.isEndlessWatch ? (
                <span className="text-xs font-semibold text-emerald-700 whitespace-nowrap">
                  자유 관전 중
                </span>
              ) : (
                <span className="text-xs font-mono-num font-bold text-emerald-700 whitespace-nowrap">
                  무개입 {world.handsOffDays}/{diffCfg.handsOffTarget}일
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 p-0.5 rounded-xl bg-slate-100 border border-slate-200 overflow-x-auto">
            {SPEED_OPTIONS.map((opt) => {
              const active = speed === opt.value;
              return (
                <button
                  key={opt.value}
                  onClick={() => setSpeed(opt.value)}
                  className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-mono-num font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.value === 0 ? (
                    <Pause className="w-3 h-3" />
                  ) : opt.value === 1 ? (
                    <Play className="w-3 h-3" />
                  ) : null}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setTutorialOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 border border-slate-300 transition-colors cursor-pointer whitespace-nowrap"
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>튜토리얼</span>
            </button>
            <button
              onClick={() => setSandboxOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shadow-xs"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>미리 시뮬레이션</span>
            </button>
            <button
              onClick={() => setRecordsOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 border border-slate-300 transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>기록</span>
            </button>
            <button
              onClick={handleEndGameToMenu}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                world.isEndlessWatch
                  ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-xs'
                  : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>게임 종료</span>
            </button>
            <button
              onClick={toggleMute}
              className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 transition-colors cursor-pointer"
              aria-label={muted ? '소리 켜기' : '소리 끄기'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Always-Visible Environment Telemetry Strip */}
        <div className="px-4 md:px-6 py-1.5 bg-slate-50 flex flex-wrap items-center justify-between gap-x-5 gap-y-1 text-xs">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <div className="flex items-center gap-1.5">
              <Thermometer className="w-3.5 h-3.5 text-rose-600 shrink-0" />
              <span className="text-slate-600 font-medium">온도</span>
              <span className="font-mono-num font-bold text-slate-950">
                {world.env.temperature.toFixed(1)}°C
              </span>
              {diffCfg.showCriteria && (
                <span
                  className={`font-mono-num font-semibold ${
                    tempOk ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  ({rules.tempMin}~{rules.tempMax}°C · {tempOk ? '적정' : '이탈'})
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <Droplets className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span className="text-slate-600 font-medium">습도</span>
              <span className="font-mono-num font-bold text-slate-950">
                {world.env.humidity.toFixed(1)}%
              </span>
              {diffCfg.showCriteria && (
                <span
                  className={`font-mono-num font-semibold ${
                    humOk ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  ({rules.humidityMin}~{rules.humidityMax}% · {humOk ? '적정' : '이탈'})
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span className="text-slate-600 font-medium">{cfg.thirdMetricName}</span>
              <span className="font-mono-num font-bold text-slate-950">
                {world.env.thirdMetric.toFixed(1)}
                {cfg.thirdMetricUnit}
              </span>
              {!diffCfg.useThirdMetricRule ? (
                <span className="text-slate-500">(참고)</span>
              ) : diffCfg.showCriteria ? (
                <span
                  className={`font-mono-num font-semibold ${
                    thirdOk ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  ({rules.thirdMin}~{rules.thirdMax}% · {thirdOk ? '적정' : '이탈'})
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {world.env.identityDriftDays > 0 ? (
              <span className="flex items-center gap-1 font-mono-num font-bold text-amber-700">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                이탈 {world.env.identityDriftDays}/{diffCfg.driftLimitDays}일
              </span>
            ) : (
              <span className="font-semibold text-emerald-700">정체성 안정</span>
            )}
          </div>
        </div>
      </div>

      {/* Main Viewport Workspace (10x10 board sits immediately below sticky header) */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 py-3 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        <div className="md:col-span-6 flex flex-col justify-center">
          <WorldCanvas
            world={world}
            selectedTool={selectedTool}
            onPlaceBlock={handlePlaceBlock}
            showMoistureOverlay={showMoistureOverlay}
          />
        </div>

        <div className="md:col-span-6">
          <ControlDeck
            world={world}
            archive={archive}
            selectedTool={selectedTool}
            onSelectTool={setSelectedTool}
            onUseWeather={handleUseWeather}
            onIntroduceAnimal={handleIntroduceAnimal}
            showMoistureOverlay={showMoistureOverlay}
            onToggleMoistureOverlay={() => setShowMoistureOverlay((v) => !v)}
          />
        </div>
      </main>

      {/* Sticky Bottom Quick-Action Dock */}
      <div className="sticky bottom-0 z-30 bg-white/95 backdrop-blur-sm border-t border-slate-200 px-4 py-2 shadow-sm">
        <div className="max-w-[1360px] mx-auto flex items-center gap-2 overflow-x-auto">
          <button
            onClick={() => setSelectedTool('inspect')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border shrink-0 cursor-pointer transition-colors ${
              selectedTool === 'inspect'
                ? 'bg-sky-600 text-white border-sky-600'
                : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>관찰</span>
          </button>

          <span className="text-slate-300 shrink-0" aria-hidden="true">|</span>

          {/* Quick Block Brushes */}
          {quickBlocks.map((b) => {
            const active = selectedTool === b.id;
            return (
              <button
                key={b.id}
                onClick={() => setSelectedTool(b.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span
                  className="w-3 h-3 rounded-xs border border-black/20 shrink-0"
                  style={{ backgroundColor: b.topColor }}
                />
                <span>{b.name.replace(' 블록', '')}</span>
              </button>
            );
          })}

          <span className="text-slate-300 shrink-0" aria-hidden="true">|</span>

          {/* Quick Animal Buttons */}
          <button
            onClick={() => handleIntroduceAnimal('herbivore')}
            disabled={world.charges.introduceHerbivore <= 0}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-40 shrink-0 cursor-pointer"
          >
            <Footprints className="w-3.5 h-3.5 text-emerald-600" />
            <span>초식+5 ({world.charges.introduceHerbivore})</span>
          </button>
          <button
            onClick={() => handleIntroduceAnimal('carnivore')}
            disabled={world.charges.introduceCarnivore <= 0}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 disabled:opacity-40 shrink-0 cursor-pointer"
          >
            <PawPrint className="w-3.5 h-3.5 text-amber-600" />
            <span>육식+5 ({world.charges.introduceCarnivore})</span>
          </button>
          {world.biome === 'forest' && (
            <button
              onClick={() => handleIntroduceAnimal('insect')}
              disabled={world.charges.introduceInsect <= 0}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-lime-50 text-lime-800 border border-lime-200 hover:bg-lime-100 disabled:opacity-40 shrink-0 cursor-pointer"
            >
              <Bug className="w-3.5 h-3.5 text-lime-600" />
              <span>곤충+5 ({world.charges.introduceInsect})</span>
            </button>
          )}

          <span className="text-slate-300 shrink-0" aria-hidden="true">|</span>

          {/* Quick Weather Powers */}
          {cfg.allowedWeather
            .filter((wId) => !(diffCfg.simplifyPlankton && wId === 'plankton_bloom'))
            .map((wId) => {
              const isDesertRain = world.biome === 'desert' && wId === 'rain';
              const disabled = isDesertRain && world.charges.rainDailyRemaining <= 0;
              return (
                <button
                  key={wId}
                  onClick={() => handleUseWeather(wId)}
                  disabled={disabled}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-50 text-slate-800 border border-slate-200 hover:bg-slate-100 disabled:opacity-40 shrink-0 cursor-pointer"
                >
                  {quickWeatherIcon(wId)}
                  <span>
                    {wId === 'rain'
                      ? '강우'
                      : wId === 'snow'
                      ? '눈'
                      : wId === 'sun'
                      ? '햇빛'
                      : wId === 'sandstorm'
                      ? '모래폭풍'
                      : wId === 'ocean_current'
                      ? '해류'
                      : '플랑크톤'}
                  </span>
                </button>
              );
            })}
        </div>
      </div>

      {toastMsg && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl bg-slate-900 border border-slate-700 shadow-xl text-xs font-semibold text-white">
          {toastMsg}
        </div>
      )}

      {sandboxOpen && (
        <SandboxModal
          initialBiome={world.biome}
          difficulty={world.difficulty}
          initialTemp={world.env.temperature}
          initialHumidity={world.env.humidity}
          initialThird={world.env.thirdMetric}
          onClose={() => setSandboxOpen(false)}
        />
      )}

      {recordsOpen && (
        <RecordsModal archive={archive} onClose={() => setRecordsOpen(false)} />
      )}

      {loadingState && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-5">
            <div className="space-y-1">
              <p className="text-xs font-bold text-sky-700">세계 생성 중</p>
              <h2 className="text-xl font-display font-bold text-slate-950">
                {loadingState.biomeName} 생태계를 불러오고 있습니다
              </h2>
            </div>

            <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-sky-600 transition-all duration-100"
                style={{ width: `${loadingState.progress}%` }}
              />
            </div>

            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5">
              <p className="text-xs font-bold text-amber-900">TIP</p>
              <p className="text-xs text-amber-950 leading-relaxed font-medium">
                {GAMEPLAY_TIPS[loadingState.tipIndex]}
              </p>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                onClick={() =>
                  setLoadingState((prev) =>
                    prev
                      ? { ...prev, tipIndex: (prev.tipIndex + 1) % GAMEPLAY_TIPS.length }
                      : null
                  )
                }
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-semibold text-slate-800 cursor-pointer whitespace-nowrap"
              >
                다른 팁 보기
              </button>
              <button
                onClick={() => setLoadingState(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              >
                바로 입장
              </button>
            </div>
          </div>
        </div>
      )}

      {(screen === 'GAME_OVER' || screen === 'VICTORY') && (
        <EndGameModal
          world={world}
          newlyUnlockedBlocks={newlyUnlockedBlocks}
          newlyCompletedHiddenQuests={newlyCompletedHiddenQuests}
          onContinueWatching={handleContinueWatching}
          onRetrySameBiome={() => startBiomeWorld(world.biome, world.difficulty)}
          onReturnToMenu={handleEndGameToMenu}
          onOpenRecords={() => setRecordsOpen(true)}
        />
      )}
    </div>
  );
}
