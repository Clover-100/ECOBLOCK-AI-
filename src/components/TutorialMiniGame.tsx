import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BLOCKS } from '../data/biomes';
import { AnimalEntity, BlockType, TileCell } from '../types/game';
import { soundFX } from '../utils/audio';
import { drawAnimal, drawBlockCell } from './WorldCanvas';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Droplets,
  Footprints,
  PawPrint,
  RotateCcw,
  Sparkles,
  Thermometer,
  Trophy,
  X,
} from 'lucide-react';

interface TutorialMiniGameProps {
  onComplete: () => void;
  onSkip: () => void;
}

const MINI_SIZE = 5;

interface MiniWorld {
  day: number;
  handsOffDays: number;
  temperature: number;
  humidity: number;
  grid: TileCell[][];
  animals: AnimalEntity[];
  herbivoreAdded: boolean;
  carnivoreAdded: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function createMiniTile(block: BlockType): TileCell {
  return {
    block,
    moisture: block === 'water' ? 100 : 12,
    fertility: 25,
    foodValue: BLOCKS[block].foodYield,
    localTempOffset: 0,
    synergyLabel: '인접 상호작용 없음',
    variant: Math.floor(Math.random() * 4),
  };
}

function updateMiniSynergies(grid: TileCell[][]): void {
  const dirs = [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ];
  for (let y = 0; y < MINI_SIZE; y++) {
    for (let x = 0; x < MINI_SIZE; x++) {
      const cell = grid[y][x];
      let waterNeighbors = 0;
      for (const [dx, dy] of dirs) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < MINI_SIZE && ny >= 0 && ny < MINI_SIZE) {
          if (grid[ny][nx].block === 'water') waterNeighbors += 1;
        }
      }
      const baseM = cell.block === 'water' ? 100 : cell.block === 'soil' ? 24 : 28;
      cell.moisture = clamp(baseM + waterNeighbors * 24, 0, 100);
      cell.localTempOffset = Number((-waterNeighbors * 1.1).toFixed(1));
      cell.synergyLabel =
        cell.block === 'water'
          ? '주변 상하좌우 칸에 수분 공급 중'
          : waterNeighbors > 0
          ? `상하좌우 물 ${waterNeighbors}칸 인접 → 수분 +${waterNeighbors * 24}%`
          : '물 블록 옆에 두면 수분이 올라갑니다';
    }
  }
}

function createInitialMiniWorld(): MiniWorld {
  const grid: TileCell[][] = Array.from({ length: MINI_SIZE }, () =>
    Array.from({ length: MINI_SIZE }, () => createMiniTile('soil'))
  );
  grid[2][2] = createMiniTile('grass');
  updateMiniSynergies(grid);
  return {
    day: 1,
    handsOffDays: 0,
    temperature: 31.2,
    humidity: 28.5,
    grid,
    animals: [],
    herbivoreAdded: false,
    carnivoreAdded: false,
  };
}

function countMiniTiles(grid: TileCell[][]) {
  let water = 0;
  let grass = 0;
  for (let y = 0; y < MINI_SIZE; y++) {
    for (let x = 0; x < MINI_SIZE; x++) {
      if (grid[y][x].block === 'water') water += 1;
      else if (grid[y][x].block === 'grass') grass += 1;
    }
  }
  return { water, grass };
}

export const TutorialMiniGame: React.FC<TutorialMiniGameProps> = ({ onComplete, onSkip }) => {
  const worldRef = useRef<MiniWorld>(createInitialMiniWorld());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animTimeRef = useRef(0);

  const [step, setStep] = useState<number>(0); // 0: water, 1: grass+env, 2: animals, 3: hands-off 5d, 4: clear!
  const [selectedBrush, setSelectedBrush] = useState<'water' | 'grass'>('water');
  const [hovered, setHovered] = useState<{ x: number; y: number } | null>(null);
  const [fastMode, setFastMode] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [, setTick] = useState(0);

  const isDrawingRef = useRef(false);
  const lastCellRef = useRef<string | null>(null);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 2800);
    return () => clearTimeout(id);
  }, [notice]);

  const resetTutorial = useCallback(() => {
    worldRef.current = createInitialMiniWorld();
    setStep(0);
    setSelectedBrush('water');
    setFastMode(false);
    setNotice(null);
    setTick((n) => n + 1);
  }, []);

  // Recompute target env and check step progression
  const syncEnvironmentAndCheck = useCallback(
    (instantNudge: boolean) => {
      const w = worldRef.current;
      const { water, grass } = countMiniTiles(w.grid);
      const waterRatio = water / (MINI_SIZE * MINI_SIZE);
      const plantRatio = grass / (MINI_SIZE * MINI_SIZE);
      const targetTemp = clamp(31.5 - waterRatio * 45 - plantRatio * 18, 14, 42);
      const targetHum = clamp(28.5 + waterRatio * 170 + plantRatio * 65, 20, 78);

      const rate = instantNudge ? 0.45 : 0.35;
      w.temperature = Number((w.temperature + (targetTemp - w.temperature) * rate).toFixed(1));
      w.humidity = Number((w.humidity + (targetHum - w.humidity) * rate).toFixed(1));

      const envOk =
        w.temperature >= 12 && w.temperature <= 27 && w.humidity >= 44 && w.humidity <= 80;

      if (step === 0 && water >= 2) {
        soundFX.playQuestComplete();
        setStep(1);
        setSelectedBrush('grass');
        showNotice('물 2칸 배치 완료! 이제 풀을 심어 먹이와 습도를 채워보세요.');
      } else if (step === 1 && grass >= 4 && envOk) {
        soundFX.playQuestComplete();
        setStep(2);
        showNotice('환경 기준 달성! 이제 초식동물과 육식동물을 놓아주세요.');
      } else if (step === 2 && w.herbivoreAdded && w.carnivoreAdded) {
        soundFX.playQuestComplete();
        w.handsOffDays = 0;
        setStep(3);
        showNotice('좋아요! 이제 아무것도 만지지 말고 5일 동안 자립하는지 지켜보세요.');
      }
    },
    [step, showNotice]
  );

  const placeMiniBlock = useCallback(
    (x: number, y: number) => {
      const w = worldRef.current;
      if (x < 0 || x >= MINI_SIZE || y < 0 || y >= MINI_SIZE) return;
      if (w.grid[y][x].block === selectedBrush) return;

      w.grid[y][x] = createMiniTile(selectedBrush);
      updateMiniSynergies(w.grid);
      soundFX.playBlockPlace(Math.floor(Math.random() * 4));

      if (step === 3 && w.handsOffDays > 0) {
        w.handsOffDays = 0;
        showNotice('블록을 조작하면 "관리자 개입"으로 판정되어 무개입 일수가 초기화됩니다!');
      }

      syncEnvironmentAndCheck(true);
      setTick((n) => n + 1);
    },
    [selectedBrush, step, showNotice, syncEnvironmentAndCheck]
  );

  const spawnMiniAnimals = useCallback(
    (kind: 'herbivore' | 'carnivore') => {
      const w = worldRef.current;
      const candidates: Array<{ x: number; y: number }> = [];
      for (let y = 0; y < MINI_SIZE; y++) {
        for (let x = 0; x < MINI_SIZE; x++) {
          if (w.grid[y][x].block !== 'water') {
            candidates.push({ x: x + 0.5, y: y + 0.5 });
          }
        }
      }
      const shuffled = [...candidates].sort(() => Math.random() - 0.5);
      const pickAt = (idx: number) =>
        shuffled.length > 0
          ? shuffled[idx % shuffled.length]
          : { x: 0.8 + (idx % 3) * 1.6, y: 0.8 + Math.floor(idx / 3) * 1.6 };

      if (kind === 'herbivore') {
        for (let i = 0; i < 4; i++) {
          const p = pickAt(i * 3);
          w.animals.push({
            id: `tut_h_${Date.now()}_${i}_${Math.random()}`,
            species: i % 2 === 0 ? 'sheep' : 'deer',
            category: 'herbivore',
            x: clamp(p.x + (Math.random() - 0.5) * 0.35, 0.4, MINI_SIZE - 0.4),
            y: clamp(p.y + (Math.random() - 0.5) * 0.35, 0.4, MINI_SIZE - 0.4),
            vx: 0,
            vy: 0,
            targetX: 0.6 + Math.random() * (MINI_SIZE - 1.2),
            targetY: 0.6 + Math.random() * (MINI_SIZE - 1.2),
            energy: 95,
            ageDays: 3,
            maxAgeDays: 50,
            daysSinceMeal: 0,
            reproduceCooldown: 0,
            state: 'wandering',
            facing: 1,
          });
        }
        w.herbivoreAdded = true;
        soundFX.playPower();
      } else {
        const p = pickAt(1);
        w.animals.push({
          id: `tut_c_${Date.now()}_${Math.random()}`,
          species: 'tiger',
          category: 'carnivore',
          x: clamp(p.x, 0.4, MINI_SIZE - 0.4),
          y: clamp(p.y, 0.4, MINI_SIZE - 0.4),
          vx: 0,
          vy: 0,
          targetX: 0.6 + Math.random() * (MINI_SIZE - 1.2),
          targetY: 0.6 + Math.random() * (MINI_SIZE - 1.2),
          energy: 95,
          ageDays: 3,
          maxAgeDays: 60,
          daysSinceMeal: 0,
          reproduceCooldown: 0,
          state: 'wandering',
          facing: -1,
        });
        w.carnivoreAdded = true;
        soundFX.playPower();
      }

      if (step === 3) {
        w.handsOffDays = 0;
      }
      syncEnvironmentAndCheck(false);
      setTick((n) => n + 1);
    },
    [step, syncEnvironmentAndCheck]
  );

  // Canvas 60fps rendering + smooth NPC movement loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const frame = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      animTimeRef.current += dt;

      const w = worldRef.current;
      // Smooth animal movement inside 5x5 grid
      for (const a of w.animals) {
        const dist = Math.hypot(a.targetX - a.x, a.targetY - a.y);
        if (dist < 0.25 || Math.random() < 0.025) {
          a.targetX = clamp(0.5 + Math.random() * (MINI_SIZE - 1), 0.35, MINI_SIZE - 0.35);
          a.targetY = clamp(0.5 + Math.random() * (MINI_SIZE - 1), 0.35, MINI_SIZE - 0.35);
        }
        const dx = a.targetX - a.x;
        const dy = a.targetY - a.y;
        const len = Math.hypot(dx, dy);
        if (len > 0.04) {
          const speed = a.category === 'carnivore' ? 0.95 : 0.75;
          const stepMove = Math.min(len, speed * dt);
          a.x = clamp(a.x + (dx / len) * stepMove, 0.35, MINI_SIZE - 0.35);
          a.y = clamp(a.y + (dy / len) * stepMove, 0.35, MINI_SIZE - 0.35);
          if (Math.abs(dx) > 0.01) a.facing = dx >= 0 ? 1 : -1;
        }
      }

      // Keep animals visually separated across the 5x5 grid
      const minSep = 0.75;
      for (let i = 0; i < w.animals.length; i++) {
        const a = w.animals[i];
        for (let j = i + 1; j < w.animals.length; j++) {
          const b = w.animals[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          if (d < minSep) {
            const angle = d > 0.001 ? Math.atan2(dy, dx) : (i * 2.399 + j) % (Math.PI * 2);
            const push = (minSep - d) * 0.35;
            a.x = clamp(a.x - Math.cos(angle) * push, 0.35, MINI_SIZE - 0.35);
            a.y = clamp(a.y - Math.sin(angle) * push, 0.35, MINI_SIZE - 0.35);
            b.x = clamp(b.x + Math.cos(angle) * push, 0.35, MINI_SIZE - 0.35);
            b.y = clamp(b.y + Math.sin(angle) * push, 0.35, MINI_SIZE - 0.35);
          }
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const size = canvas.width;
          const cs = size / MINI_SIZE;
          const t = animTimeRef.current;

          ctx.fillStyle = '#E5E1D8';
          ctx.fillRect(0, 0, size, size);

          for (let y = 0; y < MINI_SIZE; y++) {
            for (let x = 0; x < MINI_SIZE; x++) {
              drawBlockCell(ctx, w.grid[y][x], x, y, cs, t, true);
            }
          }

          ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
          ctx.lineWidth = 1.5;
          for (let i = 1; i < MINI_SIZE; i++) {
            const p = Math.round(i * cs) + 0.5;
            ctx.beginPath();
            ctx.moveTo(p, 0);
            ctx.lineTo(p, size);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, p);
            ctx.lineTo(size, p);
            ctx.stroke();
          }

          const sorted = [...w.animals].sort((a, b) => a.y - b.y);
          for (const animal of sorted) {
            drawAnimal(ctx, animal, cs, t);
          }

          if (hovered) {
            const { x: hx, y: hy } = hovered;
            const dirs = [
              [0, -1],
              [0, 1],
              [-1, 0],
              [1, 0],
            ];
            ctx.save();
            ctx.strokeStyle = '#0284C7';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 4]);
            for (const [dx, dy] of dirs) {
              const nx = hx + dx;
              const ny = hy + dy;
              if (nx >= 0 && nx < MINI_SIZE && ny >= 0 && ny < MINI_SIZE) {
                ctx.strokeRect(nx * cs + 3, ny * cs + 3, cs - 6, cs - 6);
              }
            }
            ctx.setLineDash([]);
            ctx.strokeStyle = '#0F172A';
            ctx.lineWidth = 3;
            ctx.strokeRect(hx * cs + 2, hy * cs + 2, cs - 4, cs - 4);
            ctx.restore();
          }
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [hovered]);

  // Day simulation loop for mini-world
  useEffect(() => {
    const intervalMs = fastMode ? 750 : 1550;
    const timer = setInterval(() => {
      const w = worldRef.current;
      w.day += 1;

      syncEnvironmentAndCheck(false);

      const { grass } = countMiniTiles(w.grid);
      const envOk =
        w.temperature >= 12 && w.temperature <= 27 && w.humidity >= 44 && w.humidity <= 80;

      // Mini-game animal lifecycle: herbivores reproduce every 2 days (2 -> 1), tiger eats 1 if >= 3 herbivores
      const herbs = w.animals.filter((a) => a.category === 'herbivore');
      const carns = w.animals.filter((a) => a.category === 'carnivore');

      if (w.day % 2 === 0 && herbs.length >= 2 && grass > 0 && envOk && herbs.length < 12) {
        const pairs = Math.floor(herbs.length / 2);
        const births = Math.min(pairs, 12 - herbs.length);
        for (let i = 0; i < births; i++) {
          const parent = herbs[i * 2];
          w.animals.push({
            ...parent,
            id: `tut_baby_${Date.now()}_${i}_${Math.random()}`,
            x: clamp(parent.x + (Math.random() - 0.5) * 0.8, 0.35, MINI_SIZE - 0.35),
            y: clamp(parent.y + (Math.random() - 0.5) * 0.8, 0.35, MINI_SIZE - 0.35),
            ageDays: 0,
          });
        }
      }

      if (w.day % 2 === 0 && carns.length > 0 && herbs.length >= 4) {
        // 1 tiger eats 1 herbivore per 2 days (keeping >= 3 alive in tutorial so it smoothly stabilizes)
        const victim = herbs[herbs.length - 1];
        w.animals = w.animals.filter((a) => a.id !== victim.id);
      }

      if (step === 3) {
        const postHerbs = w.animals.filter((a) => a.category === 'herbivore').length;
        const postCarns = w.animals.filter((a) => a.category === 'carnivore').length;
        if (envOk && postHerbs > 0 && postCarns > 0) {
          w.handsOffDays += 1;
          if (w.handsOffDays >= 5) {
            soundFX.playQuestComplete();
            setStep(4);
          }
        }
      }

      setTick((n) => n + 1);
    }, intervalMs);

    return () => clearInterval(timer);
  }, [fastMode, step, syncEnvironmentAndCheck]);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const gx = Math.floor(((e.clientX - rect.left) / rect.width) * MINI_SIZE);
    const gy = Math.floor(((e.clientY - rect.top) / rect.height) * MINI_SIZE);
    if (gx < 0 || gx >= MINI_SIZE || gy < 0 || gy >= MINI_SIZE) return null;
    return { x: gx, y: gy };
  };

  const w = worldRef.current;
  const { water, grass } = countMiniTiles(w.grid);
  const herbCount = w.animals.filter((a) => a.category === 'herbivore').length;
  const carnCount = w.animals.filter((a) => a.category === 'carnivore').length;
  const tempOk = w.temperature >= 12 && w.temperature <= 27;
  const humOk = w.humidity >= 44 && w.humidity <= 80;
  const inspected = hovered ? w.grid[hovered.y][hovered.x] : null;

  const stepMeta = [
    {
      title: '1단계 · 물 블록 놓기',
      desc: '아래에서 물을 고르고 5×5 땅에 2칸 이상 놓아보세요. 상하좌우 땅의 수분이 오르고 열기가 식습니다.',
    },
    {
      title: '2단계 · 풀 블록 심기',
      desc: '풀을 선택해 물 주변에 4칸 이상 심어보세요. 초식동물 먹이가 생기고 온도(12~27°C)·습도(44~80%)가 안정됩니다.',
    },
    {
      title: '3단계 · 동물 놓아주기',
      desc: '먹이 환경이 준비되었습니다! 초식동물 +4와 육식동물 +1을 차례로 눌러 생태계 먹이사슬을 완성하세요.',
    },
    {
      title: '4단계 · 손 떼고 5일 버티기 (클리어 체험)',
      desc: '이제 아무 블록도 만지지 말고 5일 동안 생태계가 스스로 버티는지 지켜보세요. 2일마다 초식동물이 번식합니다!',
    },
    {
      title: '튜토리얼 완료!',
      desc: '감을 잡으셨네요! 이제 10×10 본 세계(사막 · 바다 · 숲)에서 나만의 생태계를 완성해 보세요.',
    },
  ][step];

  const progressPercent = Math.round((Math.min(step, 4) / 4) * 100);
  const currentStepTargetText =
    step === 0
      ? `물 블록 ${water}/2칸`
      : step === 1
      ? `풀 ${grass}/4칸 · 온습도 ${tempOk && humOk ? '적정' : '조절 중'}`
      : step === 2
      ? `초식 ${herbCount}마리 · 육식 ${carnCount}마리`
      : step === 3
      ? `무개입 ${w.handsOffDays}/5일`
      : '모든 단계 완료!';

  return (
    <div className="min-h-screen bg-[#F3F5F8] text-slate-900 flex flex-col">
      {/* Always-Sticky Top Progress & Telemetry Bar */}
      <div className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200 shadow-xs">
        <header className="flex flex-wrap items-center justify-between gap-3 px-4 md:px-6 py-2.5 border-b border-slate-100">
          <div className="flex items-baseline gap-2.5 whitespace-nowrap shrink-0">
            <span className="text-base md:text-lg font-display font-bold text-slate-950">에코블록</span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span className="text-xs font-semibold text-sky-700">미니 튜토리얼 (5×5)</span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span className="text-xs font-mono-num font-bold text-slate-800">Day {w.day}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setFastMode((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-mono-num font-semibold border cursor-pointer transition-colors whitespace-nowrap ${
                fastMode
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
              }`}
            >
              속도 {fastMode ? '2×' : '1×'}
            </button>
            <button
              onClick={resetTutorial}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-semibold text-slate-800 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>초기화</span>
            </button>
            <button
              onClick={onSkip}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              <span>건너뛰기</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* Fixed Tutorial Progress + Live Env Strip */}
        <div className="px-4 md:px-6 py-2 bg-slate-50 flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 text-xs">
          <div className="flex items-center gap-3 min-w-[240px] flex-1 max-w-md">
            <span className="font-mono-num font-bold text-sky-700 whitespace-nowrap shrink-0">
              {step >= 4 ? '완료 4/4' : `${step + 1}/4단계`}
            </span>
            <div className="flex-1 h-2 rounded-full bg-slate-200 overflow-hidden min-w-[80px]">
              <div
                className={`h-full transition-all duration-300 ${
                  step >= 4 ? 'bg-emerald-600' : 'bg-sky-600'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <span className="font-mono-num font-semibold text-slate-800 whitespace-nowrap shrink-0">
              {currentStepTargetText}
            </span>
          </div>

          <div className="flex items-center gap-4 shrink-0 font-mono-num">
            <span className={tempOk ? 'text-emerald-700 font-semibold' : 'text-rose-600 font-semibold'}>
              온도 {w.temperature.toFixed(1)}°C (12~27)
            </span>
            <span className={humOk ? 'text-emerald-700 font-semibold' : 'text-rose-600 font-semibold'}>
              습도 {w.humidity.toFixed(1)}% (44~80)
            </span>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-5 py-5 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive 5x5 Mini Board & Controls */}
        <section className="md:col-span-6 flex flex-col items-center gap-3">
          {/* Live Telemetry Row */}
          <div className="w-full max-w-[400px] grid grid-cols-2 gap-2 text-xs">
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-slate-200">
              <span className="flex items-center gap-1.5 text-slate-600 font-medium">
                <Thermometer className="w-3.5 h-3.5 text-rose-600" />
                온도
              </span>
              <span className={`font-mono-num font-bold ${tempOk ? 'text-emerald-700' : 'text-rose-600'}`}>
                {w.temperature.toFixed(1)}°C {tempOk ? '적정' : '높음'}
              </span>
            </div>
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-slate-200">
              <span className="flex items-center gap-1.5 text-slate-600 font-medium">
                <Droplets className="w-3.5 h-3.5 text-sky-600" />
                습도
              </span>
              <span className={`font-mono-num font-bold ${humOk ? 'text-emerald-700' : 'text-rose-600'}`}>
                {w.humidity.toFixed(1)}% {humOk ? '적정' : '건조'}
              </span>
            </div>
          </div>

          {/* 5x5 Canvas */}
          <div className="relative w-full max-w-[400px] rounded-2xl overflow-hidden border border-slate-300 bg-white shadow-md">
            <canvas
              ref={canvasRef}
              width={500}
              height={500}
              onPointerDown={(e) => {
                const c = getCoords(e);
                if (!c) return;
                setHovered(c);
                isDrawingRef.current = true;
                lastCellRef.current = `${c.x},${c.y}`;
                placeMiniBlock(c.x, c.y);
              }}
              onPointerMove={(e) => {
                const c = getCoords(e);
                setHovered(c);
                if (!isDrawingRef.current || !c) return;
                const k = `${c.x},${c.y}`;
                if (lastCellRef.current !== k) {
                  lastCellRef.current = k;
                  placeMiniBlock(c.x, c.y);
                }
              }}
              onPointerUp={() => {
                isDrawingRef.current = false;
                lastCellRef.current = null;
              }}
              onPointerLeave={() => {
                isDrawingRef.current = false;
                lastCellRef.current = null;
                setHovered(null);
              }}
              className="w-full aspect-square block cursor-crosshair touch-none"
            />
            <div className="pointer-events-none absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-white/92 border border-slate-300 text-xs font-semibold text-slate-900">
              선택 중: {selectedBrush === 'water' ? '물 블록' : '풀 블록'}
            </div>
          </div>

          {/* Hover Synergy Line */}
          <div className="w-full max-w-[400px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-700 flex items-center justify-between gap-2 min-h-[38px]">
            {inspected ? (
              <>
                <span className="font-bold text-slate-900 shrink-0">
                  {BLOCKS[inspected.block].name}
                </span>
                <span className="truncate text-slate-600">{inspected.synergyLabel}</span>
                <span className="font-mono-num font-semibold text-sky-700 shrink-0">
                  수분 {Math.round(inspected.moisture)}%
                </span>
              </>
            ) : (
              <span className="flex items-center gap-1.5 text-slate-500">
                <Sparkles className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                칸을 클릭하거나 드래그해 블록을 놓아보세요.
              </span>
            )}
          </div>

          {/* Mini Action Palette */}
          <div className="w-full max-w-[400px] p-3 rounded-2xl bg-white border border-slate-200 space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setSelectedBrush('water')}
                className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                  selectedBrush === 'water'
                    ? 'bg-sky-600 text-white border-sky-600'
                    : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span
                  className="w-3 h-3 rounded-xs border border-black/20"
                  style={{ backgroundColor: BLOCKS.water.topColor }}
                />
                <span>물 블록 놓기</span>
              </button>
              <button
                onClick={() => setSelectedBrush('grass')}
                className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                  selectedBrush === 'grass'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span
                  className="w-3 h-3 rounded-xs border border-black/20"
                  style={{ backgroundColor: BLOCKS.grass.topColor }}
                />
                <span>풀 블록 심기</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => spawnMiniAnimals('herbivore')}
                disabled={step < 2}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                <Footprints className="w-3.5 h-3.5 text-emerald-600" />
                <span>초식동물 +4 ({herbCount}마리)</span>
              </button>
              <button
                onClick={() => spawnMiniAnimals('carnivore')}
                disabled={step < 2}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                <PawPrint className="w-3.5 h-3.5 text-amber-600" />
                <span>육식동물 +1 ({carnCount}마리)</span>
              </button>
            </div>
          </div>
        </section>

        {/* Right: Step-by-Step Mission + Clear / Game Over Rules */}
        <section className="md:col-span-6 space-y-4">
          {/* Active Step Card */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4 shadow-xs">
            <div className="space-y-1.5">
              <h1 className="text-xl font-display font-bold text-slate-950">{stepMeta.title}</h1>
              <p className="text-sm text-slate-600 leading-relaxed">{stepMeta.desc}</p>
            </div>

            {/* Live Step Checklist */}
            <div className="pt-2 border-t border-slate-100 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 font-semibold text-slate-800">
                  <CheckCircle2
                    className={`w-4 h-4 ${water >= 2 ? 'text-emerald-600' : 'text-slate-300'}`}
                  />
                  1. 물 블록 2칸 이상 배치
                </span>
                <span className="font-mono-num font-bold text-slate-700">{water}/2</span>
              </div>

              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 font-semibold text-slate-800">
                  <CheckCircle2
                    className={`w-4 h-4 ${
                      grass >= 4 && tempOk && humOk ? 'text-emerald-600' : 'text-slate-300'
                    }`}
                  />
                  2. 풀 4칸 + 적정 온습도 진입
                </span>
                <span className="font-mono-num font-bold text-slate-700">
                  풀 {grass}/4 · {tempOk && humOk ? '적정' : '조절중'}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 font-semibold text-slate-800">
                  <CheckCircle2
                    className={`w-4 h-4 ${
                      w.herbivoreAdded && w.carnivoreAdded ? 'text-emerald-600' : 'text-slate-300'
                    }`}
                  />
                  3. 초식 · 육식동물 놓아주기
                </span>
                <span className="font-mono-num font-bold text-slate-700">
                  초식 {herbCount} · 육식 {carnCount}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 font-semibold text-slate-800">
                  <CheckCircle2
                    className={`w-4 h-4 ${step >= 4 ? 'text-emerald-600' : 'text-slate-300'}`}
                  />
                  4. 개입 없이 5일 버티기
                </span>
                <span className="font-mono-num font-bold text-emerald-700">
                  {step >= 4 ? '5/5일 완료' : `${w.handsOffDays}/5일`}
                </span>
              </div>
            </div>

            {notice && (
              <div className="px-3.5 py-2.5 rounded-xl bg-sky-50 border border-sky-200 text-xs font-semibold text-sky-900">
                {notice}
              </div>
            )}

            {step === 4 && (
              <div className="pt-2 flex flex-wrap gap-2">
                <button
                  onClick={onComplete}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                >
                  <span>세계 선택하고 본 게임 시작</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={resetTutorial}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-semibold text-slate-800 cursor-pointer whitespace-nowrap"
                >
                  한 번 더 연습
                </button>
              </div>
            )}
          </div>

          {/* Simple Win / Fail Rules Card */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3.5">
            <h2 className="text-sm font-display font-bold text-slate-950">
              어떻게 하면 깨고, 어떻게 하면 지는지 한눈에 보기
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5">
                <p className="flex items-center gap-1.5 font-bold text-emerald-900">
                  <Trophy className="w-4 h-4 text-emerald-600" />
                  <span>이렇게 하면 깹니다 (승리)</span>
                </p>
                <ul className="space-y-1 text-emerald-950 leading-relaxed">
                  <li>1. 온도 · 습도 · 토양을 생태계 기준 안에 유지</li>
                  <li>2. 초식 · 육식(숲은 곤충 포함) 모두 생존 및 균형</li>
                  <li>3. 개입 없이 목표 일수(초보 30일~고수 100일) 버티기</li>
                </ul>
              </div>

              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 space-y-1.5">
                <p className="flex items-center gap-1.5 font-bold text-rose-900">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  <span>이러면 깨집니다 (게임 오버)</span>
                </p>
                <ul className="space-y-1 text-rose-950 leading-relaxed">
                  <li>1. 온도·습도 등이 기준을 며칠 연속 벗어나 변질됨</li>
                  <li>2. 세계에 살던 모든 동물이 멸종함</li>
                  <li className="text-rose-800 font-medium">
                    ※ 실패해도 기록이 남아 다음 판 힌트로 쓸 수 있어요!
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
