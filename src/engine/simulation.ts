import { BIOME_CONFIGS, BLOCKS, DIFFICULTY_CONFIGS, getEffectiveRules, WEATHER_POWERS } from '../data/biomes';
import {
  AnimalCategory,
  AnimalEntity,
  AnimalSpecies,
  BiomeId,
  BlockType,
  DifficultyMode,
  GRID_SIZE,
  QuestProgress,
  SandboxParams,
  TileCell,
  WeatherPowerId,
  WorldState,
} from '../types/game';

let uidCounter = 1;
function nextId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${uidCounter}_${Math.floor(Math.random() * 10000)}`;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function createEmptyTile(block: BlockType = 'empty'): TileCell {
  return {
    block,
    moisture: block === 'water' || block === 'deep_water' ? 100 : 10,
    fertility: 20,
    foodValue: BLOCKS[block].foodYield,
    localTempOffset: 0,
    synergyLabel: '인접 상호작용 없음',
    variant: Math.floor(Math.random() * 4),
  };
}

export function computeNeighborInteractions(grid: TileCell[][], biome: BiomeId): void {
  const dirs = [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ];

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const cell = grid[y][x];
      const def = BLOCKS[cell.block];

      let waterNeighbors = 0;
      let plantNeighbors = 0;
      let shadeNeighbors = 0;
      let dryNeighbors = 0;
      let fertileNeighbors = 0;

      for (const [dx, dy] of dirs) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) continue;
        const nBlock = grid[ny][nx].block;
        const nDef = BLOCKS[nBlock];

        if (nDef.providesWater || nBlock === 'water' || nBlock === 'deep_water') {
          waterNeighbors += 1;
        }
        if (nDef.category === 'plant') {
          plantNeighbors += 1;
        }
        if (nDef.providesShade) {
          shadeNeighbors += 1;
        }
        if (nBlock === 'sand' || nBlock === 'sandstone' || nBlock === 'gravel' || nBlock === 'empty') {
          dryNeighbors += 1;
        }
        if (nBlock === 'moss' || nBlock === 'mushroom' || nBlock === 'clam_bed' || nBlock === 'coral_reef') {
          fertileNeighbors += 1;
        }
      }

      // Compute local moisture (상하좌우 interaction)
      let baseMoisture =
        cell.block === 'water' || cell.block === 'deep_water'
          ? 100
          : cell.block === 'soil'
          ? 28
          : cell.block === 'moss'
          ? 55
          : cell.block === 'shoal'
          ? 65
          : cell.block === 'sand'
          ? 8
          : 12;

      if (biome === 'ocean' && (cell.block === 'seaweed' || cell.block === 'coral_reef' || cell.block === 'clam_bed')) {
        baseMoisture = 95;
      }

      const moisture = clamp(
        baseMoisture + waterNeighbors * 24 + fertileNeighbors * 10 - dryNeighbors * 4,
        0,
        100
      );

      const fertility = clamp(
        (cell.block === 'soil' ? 40 : cell.block === 'sand' ? 15 : 25) +
          waterNeighbors * 12 +
          fertileNeighbors * 16 +
          plantNeighbors * 5,
        0,
        100
      );

      const localTempOffset = Number(
        (-waterNeighbors * 1.1 - shadeNeighbors * 0.9 + dryNeighbors * 0.6).toFixed(1)
      );

      const notes: string[] = [];
      if (waterNeighbors > 0) {
        notes.push(`상하좌우 물 인접 ${waterNeighbors}칸 → 수분 +${waterNeighbors * 24}%`);
      }
      if (shadeNeighbors > 0) {
        notes.push(`그늘 인접 ${shadeNeighbors}칸 → 국소 온도 완화`);
      }
      if (fertileNeighbors > 0) {
        notes.push(`생태 보조 블록 인접 → 비옥도 상승`);
      }
      if (notes.length === 0 && dryNeighbors > 0 && cell.block !== 'empty') {
        notes.push(`주변 건조 지형 영향 (수분 감소)`);
      }

      cell.moisture = moisture;
      cell.fertility = fertility;
      cell.localTempOffset = localTempOffset;
      cell.synergyLabel = notes.length > 0 ? notes.join(' · ') : '특별한 상하좌우 상호작용 없음';

      // Ensure non-plant blocks hold 0 edible foodValue
      if (def.category !== 'plant') {
        cell.foodValue = 0;
      }
    }
  }
}

function buildInitialQuests(biome: BiomeId, difficulty: DifficultyMode): QuestProgress[] {
  const plantLabel = biome === 'ocean' ? '해초/수생 식물 블록' : '식물 블록';
  const handsOffQuestTarget =
    difficulty === 'beginner' ? 8 : difficulty === 'intermediate' ? 10 : 12;
  return [
    {
      id: 'q_plants_40',
      title: '초록의 기반 다지기',
      description: `지도에 ${plantLabel} 20개 이상 조성하기`,
      current: 0,
      target: 20,
      completed: false,
      rewardText: '제한 권한 횟수 +1 회복',
    },
    {
      id: 'q_water_synergy',
      title: '상하좌우 수분 시너지',
      description: '물/바다 블록 상하좌우에 인접한 식물 6개 배치하기',
      current: 0,
      target: 6,
      completed: false,
      rewardText: '제한 권한 횟수 +1 회복',
    },
    {
      id: 'q_handsoff_12',
      title: '신 없는 자립의 시작',
      description: `관리자 개입 없이 ${handsOffQuestTarget}일 연속 유지하기`,
      current: 0,
      target: handsOffQuestTarget,
      completed: false,
      rewardText: '제한 권한 횟수 +1 회복',
    },
  ];
}

export function createCollapsedWorld(
  biome: BiomeId,
  difficulty: DifficultyMode = 'intermediate'
): WorldState {
  const cfg = BIOME_CONFIGS[biome];
  const grid: TileCell[][] = Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => createEmptyTile('empty'))
  );

  // Scatter collapsed wasteland terrain specific to the chosen biome
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const r = Math.random();
      if (biome === 'desert') {
        if (r < 0.56) grid[y][x] = createEmptyTile('sand');
        else if (r < 0.63) grid[y][x] = createEmptyTile('rock');
        else if (r < 0.645) grid[y][x] = createEmptyTile('desert_shrub');
      } else if (biome === 'ocean') {
        if (r < 0.34) grid[y][x] = createEmptyTile('shoal');
        else if (r < 0.54) grid[y][x] = createEmptyTile('water');
        else if (r < 0.555) grid[y][x] = createEmptyTile('seaweed');
      } else {
        // forest
        if (r < 0.35) grid[y][x] = createEmptyTile('soil');
        else if (r < 0.43) grid[y][x] = createEmptyTile('rock');
        else if (r < 0.455) grid[y][x] = createEmptyTile('grass');
      }
    }
  }

  // Tiny remnant oasis / stream / pool at center of 10x10 map
  if (biome === 'ocean') {
    for (let y = 4; y <= 5; y++) {
      for (let x = 4; x <= 5; x++) {
        grid[y][x] = createEmptyTile('water');
      }
    }
  } else if (biome === 'desert') {
    grid[4][4] = createEmptyTile('sand');
    grid[4][5] = createEmptyTile('cactus');
    grid[5][4] = createEmptyTile('desert_shrub');
  } else {
    grid[4][4] = createEmptyTile('soil');
    grid[4][5] = createEmptyTile('grass');
    grid[5][4] = createEmptyTile('pine');
  }

  computeNeighborInteractions(grid, biome);

  const world: WorldState = {
    biome,
    difficulty,
    day: 1,
    dayAccumulator: 0,
    handsOffDays: 0,
    balanceStreakDays: 0,
    totalBlocksPlaced: 0,
    grid,
    animals: [],
    hasHadAnimals: false,
    env: {
      temperature: cfg.initialCollapsedEnv.temperature,
      humidity: cfg.initialCollapsedEnv.humidity,
      thirdMetric: cfg.initialCollapsedEnv.thirdMetric,
      planktonLevel:
        biome === 'ocean' && DIFFICULTY_CONFIGS[difficulty].simplifyPlankton
          ? 75
          : cfg.initialCollapsedEnv.planktonLevel,
      activeWeather: null,
      rainLushDays: 0,
      identityDriftDays: 0,
      isIdentityOutOfBounds: true,
    },
    charges: {
      introduceHerbivore: 5,
      introduceCarnivore: 5,
      introduceInsect: biome === 'forest' ? 5 : 0,
      rainDailyRemaining: biome === 'desert' ? 1 : 99,
    },
    quests: buildInitialQuests(biome, difficulty),
    history: [],
    events: [
      {
        id: nextId('ev'),
        day: 1,
        text: `${cfg.name} 세계가 황폐해진 상태로 깨어났습니다. 블록과 생물을 조율해 자립 생태계를 만드세요.`,
        tone: 'warn',
      },
    ],
    lastCollapseReason: null,
    lastOutcome: null,
    birthCount: 0,
    naturalDeathCount: 0,
    starveDeathCount: 0,
    predationCount: 0,
  };

  evaluateQuests(world);
  recordSnapshot(world);
  return world;
}

function recordSnapshot(world: WorldState): void {
  const counts = countWorldEntities(world);
  world.history.push({
    day: world.day,
    temperature: Number(world.env.temperature.toFixed(1)),
    humidity: Number(world.env.humidity.toFixed(1)),
    thirdMetric: Number(world.env.thirdMetric.toFixed(1)),
    herbivores: counts.herbivores,
    carnivores: counts.carnivores,
    insects: counts.insects,
    plants: counts.plants,
  });
  if (world.history.length > 140) {
    world.history.shift();
  }
}

export function countWorldEntities(world: WorldState) {
  let herbivores = 0;
  let carnivores = 0;
  let insects = 0;
  for (const a of world.animals) {
    if (a.category === 'herbivore') herbivores += 1;
    else if (a.category === 'carnivore') carnivores += 1;
    else if (a.category === 'insect') insects += 1;
  }

  let plants = 0;
  let waterBlocks = 0;
  let waterAdjacentPlants = 0;
  const dirs = [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ];

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const b = world.grid[y][x].block;
      const def = BLOCKS[b];
      if (def.category === 'plant') {
        plants += 1;
        let hasWater = false;
        for (const [dx, dy] of dirs) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < GRID_SIZE && ny >= 0 && ny < GRID_SIZE) {
            const nb = world.grid[ny][nx].block;
            if (nb === 'water' || nb === 'deep_water') {
              hasWater = true;
              break;
            }
          }
        }
        if (hasWater) waterAdjacentPlants += 1;
      }
      if (b === 'water' || b === 'deep_water') {
        waterBlocks += 1;
      }
    }
  }

  return { herbivores, carnivores, insects, plants, waterBlocks, waterAdjacentPlants };
}

export function placeBlockOnGrid(
  world: WorldState,
  x: number,
  y: number,
  block: BlockType
): boolean {
  if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) return false;
  if (world.grid[y][x].block === block) return false;

  // Replace existing block directly (블록은 중복 적용 시 새로 추가한 블록으로 대체)
  const cell = createEmptyTile(block);
  world.grid[y][x] = cell;
  world.totalBlocksPlaced += 1;
  world.handsOffDays = 0; // Admin intervention resets hands-off streak
  computeNeighborInteractions(world.grid, world.biome);
  return true;
}

export function applyWeatherPower(
  world: WorldState,
  weatherId: WeatherPowerId
): { ok: boolean; message: string } {
  const cfg = BIOME_CONFIGS[world.biome];
  if (!cfg.allowedWeather.includes(weatherId)) {
    return { ok: false, message: '현재 생태계에서는 사용할 수 없는 권한입니다.' };
  }
  if (world.biome === 'desert' && weatherId === 'rain') {
    if (world.charges.rainDailyRemaining <= 0) {
      return { ok: false, message: '사막의 인공 강우는 하루 1회만 사용할 수 있습니다.' };
    }
    world.charges.rainDailyRemaining -= 1;
  }

  const info = WEATHER_POWERS[weatherId];
  world.env.activeWeather = {
    id: weatherId,
    name: info.name,
    remainingDays: weatherId === 'ocean_current' ? 4 : 3,
  };
  world.handsOffDays = 0;

  // Immediate pulse effect + ongoing weather duration effect
  if (weatherId === 'rain') {
    world.env.rainLushDays = 7;
    world.env.humidity = clamp(world.env.humidity + 6.5, 0, 100);
    world.env.thirdMetric = clamp(world.env.thirdMetric + 5.0, 0, 100);
    world.env.temperature = clamp(world.env.temperature - 2.4, -5, 60);
    // Boost food growth slightly across moist tiles
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const cell = world.grid[y][x];
        if (BLOCKS[cell.block].category === 'plant') {
          cell.foodValue = clamp(cell.foodValue + 18, 0, 100);
        }
      }
    }
  } else if (weatherId === 'snow') {
    world.env.temperature = clamp(world.env.temperature - 5.5, -5, 60);
    world.env.humidity = clamp(world.env.humidity + 3.0, 0, 100);
  } else if (weatherId === 'sun') {
    world.env.temperature = clamp(world.env.temperature + 3.8, -5, 60);
    world.env.humidity = clamp(world.env.humidity - 5.5, 0, 100);
    world.env.thirdMetric = clamp(world.env.thirdMetric - 3.0, 0, 100);
  } else if (weatherId === 'sandstorm') {
    world.env.temperature = clamp(world.env.temperature + 4.5, -5, 60);
    world.env.humidity = clamp(world.env.humidity - 8.0, 0, 100);
    world.env.thirdMetric = clamp(world.env.thirdMetric - 5.0, 0, 100);
  } else if (weatherId === 'ocean_current') {
    world.env.thirdMetric = clamp(world.env.thirdMetric + 14.0, 0, 100);
    world.env.temperature = clamp(
      world.env.temperature + (18 - world.env.temperature) * 0.25,
      -5,
      60
    );
  } else if (weatherId === 'plankton_bloom') {
    world.env.planktonLevel = clamp(world.env.planktonLevel + 28, 0, 100);
    world.env.thirdMetric = clamp(world.env.thirdMetric + 3.5, 0, 100);
  }

  world.events.unshift({
    id: nextId('ev'),
    day: world.day,
    text: `관리자 권한 발동: ${info.name} (${info.effectSummary})`,
    tone: 'neutral',
  });
  if (world.events.length > 30) world.events.pop();

  return { ok: true, message: `${info.name} 발동` };
}

function createCreature(
  species: AnimalSpecies,
  category: AnimalCategory,
  x: number,
  y: number
): AnimalEntity {
  const maxAgeDays =
    category === 'insect'
      ? 24 + Math.floor(Math.random() * 14)
      : category === 'herbivore'
      ? 46 + Math.floor(Math.random() * 20)
      : 60 + Math.floor(Math.random() * 24);

  return {
    id: nextId(species),
    species,
    category,
    x: clamp(x, 0.5, GRID_SIZE - 0.5),
    y: clamp(y, 0.5, GRID_SIZE - 0.5),
    vx: 0,
    vy: 0,
    targetX: clamp(x + (Math.random() - 0.5) * 4, 0.5, GRID_SIZE - 0.5),
    targetY: clamp(y + (Math.random() - 0.5) * 4, 0.5, GRID_SIZE - 0.5),
    energy: 92,
    ageDays: 2 + Math.floor(Math.random() * 4),
    maxAgeDays,
    daysSinceMeal: 0,
    reproduceCooldown: 0,
    state: 'wandering',
    facing: Math.random() > 0.5 ? 1 : -1,
  };
}

function pickSpreadSpawnCoordinates(
  world: WorldState,
  category: AnimalCategory,
  count: number
): Array<{ x: number; y: number }> {
  const candidates: Array<{ x: number; y: number }> = [];
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const b = world.grid[y][x].block;
      if (world.biome === 'ocean') {
        if (b === 'water' || b === 'deep_water' || b === 'seaweed' || b === 'coral_reef') {
          candidates.push({ x: x + 0.5, y: y + 0.5 });
        }
      } else if (category === 'herbivore' || category === 'insect') {
        if (BLOCKS[b].category === 'plant' || b === 'soil' || b === 'sand') {
          candidates.push({ x: x + 0.5, y: y + 0.5 });
        }
      } else {
        if (b !== 'water' && b !== 'deep_water') {
          candidates.push({ x: x + 0.5, y: y + 0.5 });
        }
      }
    }
  }

  // Shuffle candidates so each introduced creature lands in a distinct area
  const pool =
    candidates.length > 0
      ? [...candidates].sort(() => Math.random() - 0.5)
      : Array.from({ length: count }, () => ({
          x: 0.9 + Math.random() * (GRID_SIZE - 1.8),
          y: 0.9 + Math.random() * (GRID_SIZE - 1.8),
        }));

  const chosen: Array<{ x: number; y: number }> = [];
  for (const pt of pool) {
    if (chosen.length >= count) break;
    const tooClose = chosen.some((c) => Math.hypot(c.x - pt.x, c.y - pt.y) < 1.8);
    if (!tooClose) {
      chosen.push({
        x: clamp(pt.x + (Math.random() - 0.5) * 0.4, 0.5, GRID_SIZE - 0.5),
        y: clamp(pt.y + (Math.random() - 0.5) * 0.4, 0.5, GRID_SIZE - 0.5),
      });
    }
  }
  while (chosen.length < count) {
    const pt = pool[chosen.length % pool.length];
    chosen.push({
      x: clamp(pt.x + (Math.random() - 0.5) * 0.7, 0.5, GRID_SIZE - 0.5),
      y: clamp(pt.y + (Math.random() - 0.5) * 0.7, 0.5, GRID_SIZE - 0.5),
    });
  }
  return chosen;
}

export function introduceAnimals(
  world: WorldState,
  category: AnimalCategory
): { ok: boolean; message: string } {
  if (category === 'herbivore') {
    if (world.charges.introduceHerbivore <= 0) {
      return { ok: false, message: '초식동물 도입 횟수를 모두 사용했습니다.' };
    }
    world.charges.introduceHerbivore -= 1;
  } else if (category === 'carnivore') {
    if (world.charges.introduceCarnivore <= 0) {
      return { ok: false, message: '육식동물 도입 횟수를 모두 사용했습니다.' };
    }
    world.charges.introduceCarnivore -= 1;
  } else {
    if (world.biome !== 'forest') {
      return { ok: false, message: '곤충은 숲 생태계 전용 생물 분류입니다.' };
    }
    if (world.charges.introduceInsect <= 0) {
      return { ok: false, message: '곤충 도입 횟수를 모두 사용했습니다.' };
    }
    world.charges.introduceInsect -= 1;
  }

  // 1회 도입 개체 수: 5마리 (지도 곳곳에 분산 배치)
  const spawnPoints = pickSpreadSpawnCoordinates(world, category, 5);
  for (let i = 0; i < 5; i++) {
    let species: AnimalSpecies;
    if (world.biome === 'ocean') {
      species = category === 'carnivore' ? 'shark' : 'sea_turtle';
    } else if (category === 'insect') {
      species = 'insect';
    } else if (category === 'carnivore') {
      species = 'tiger';
    } else {
      species = i % 2 === 0 ? 'sheep' : 'deer';
    }
    const { x: sx, y: sy } = spawnPoints[i];
    const creature = createCreature(species, category, sx, sy);
    if (category === 'carnivore') {
      // Stagger initial hunger across newly introduced predators so they don't wipe out prey at once
      creature.daysSinceMeal = i % 2 === 0 ? 0 : -1;
    }
    world.animals.push(creature);
  }

  world.hasHadAnimals = true;
  world.handsOffDays = 0;

  const label =
    category === 'herbivore' ? '초식동물' : category === 'carnivore' ? '육식동물' : '곤충';
  world.events.unshift({
    id: nextId('ev'),
    day: world.day,
    text: `${label} 5마리가 세계에 도입되었습니다.`,
    tone: 'good',
  });
  if (world.events.length > 30) world.events.pop();

  return { ok: true, message: `${label} 5마리 도입 완료` };
}

function restoreRandomLimitedCharge(world: WorldState): string | null {
  const options: Array<{ key: keyof WorldState['charges']; label: string; max: number }> = [
    { key: 'introduceHerbivore', label: '초식동물 도입', max: 5 },
    { key: 'introduceCarnivore', label: '육식동물 도입', max: 5 },
  ];
  if (world.biome === 'forest') {
    options.push({ key: 'introduceInsect', label: '곤충 도입', max: 5 });
  }
  if (world.biome === 'desert') {
    options.push({ key: 'rainDailyRemaining', label: '사막 인공 강우', max: 2 });
  }

  const depleted = options.filter((o) => world.charges[o.key] < o.max);
  const pool = depleted.length > 0 ? depleted : options;
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  world.charges[chosen.key] = Math.min(chosen.max + 1, world.charges[chosen.key] + 1);
  return chosen.label;
}

export function evaluateQuests(world: WorldState): void {
  const counts = countWorldEntities(world);

  for (const q of world.quests) {
    if (q.completed) continue;
    if (q.id === 'q_plants_40') {
      q.current = counts.plants;
    } else if (q.id === 'q_water_synergy') {
      q.current = counts.waterAdjacentPlants;
    } else if (q.id === 'q_handsoff_12') {
      q.current = world.handsOffDays;
    }

    if (q.current >= q.target) {
      q.completed = true;
      const restored = restoreRandomLimitedCharge(world);
      world.events.unshift({
        id: nextId('ev'),
        day: world.day,
        text: `퀘스트 달성 [${q.title}] → ${restored ?? '권한'} 횟수 1회 회복!`,
        tone: 'good',
      });
      if (world.events.length > 30) world.events.pop();
    }
  }
}

function isEnvironmentWithinHiddenRules(world: WorldState): boolean {
  const rules = getEffectiveRules(world.biome, world.difficulty);
  const diffCfg = DIFFICULTY_CONFIGS[world.difficulty];
  const { temperature, humidity, thirdMetric } = world.env;
  const tempOk = temperature >= rules.tempMin && temperature <= rules.tempMax;
  const humOk = humidity >= rules.humidityMin && humidity <= rules.humidityMax;
  const thirdOk = !diffCfg.useThirdMetricRule || (thirdMetric >= rules.thirdMin && thirdMetric <= rules.thirdMax);
  return tempOk && humOk && thirdOk;
}

// Smooth NPC movement loop with wide roaming and separation so animals scatter visibly
export function stepEntities(world: WorldState, dtSeconds: number, speedMultiplier: number): void {
  if (speedMultiplier <= 0) return;
  const moveFactor = Math.min(speedMultiplier, 8);

  const herbivores = world.animals.filter((a) => a.category === 'herbivore');
  const carnivores = world.animals.filter((a) => a.category === 'carnivore');

  for (const a of world.animals) {
    // Choose target occasionally or when close — roam across the whole 10x10 map
    const distToTarget = Math.hypot(a.targetX - a.x, a.targetY - a.y);
    if (distToTarget < 0.35 || Math.random() < 0.025 * moveFactor) {
      if (a.category === 'carnivore' && herbivores.length > 0 && a.daysSinceMeal >= 1.2) {
        // Hunt nearest herbivore
        let nearest = herbivores[0];
        let bestD = Infinity;
        for (const h of herbivores) {
          const d = Math.hypot(h.x - a.x, h.y - a.y);
          if (d < bestD) {
            bestD = d;
            nearest = h;
          }
        }
        a.targetX = nearest.x;
        a.targetY = nearest.y;
        a.state = 'hunting';
      } else if (a.category === 'herbivore') {
        // Check for nearby predator -> flee with slight angle scatter
        let threat: AnimalEntity | null = null;
        for (const c of carnivores) {
          if (Math.hypot(c.x - a.x, c.y - a.y) < 3.0) {
            threat = c;
            break;
          }
        }
        if (threat) {
          const jitterX = (Math.random() - 0.5) * 2.0;
          const jitterY = (Math.random() - 0.5) * 2.0;
          a.targetX = clamp(a.x + (a.x - threat.x) * 1.6 + jitterX, 0.6, GRID_SIZE - 0.6);
          a.targetY = clamp(a.y + (a.y - threat.y) * 1.6 + jitterY, 0.6, GRID_SIZE - 0.6);
          a.state = 'fleeing';
        } else {
          // Sample random spots across the entire map so herbivores spread out evenly
          let foundFood = false;
          for (let tries = 0; tries < 6; tries++) {
            const tx = Math.floor(Math.random() * GRID_SIZE);
            const ty = Math.floor(Math.random() * GRID_SIZE);
            const cell = world.grid[ty][tx];
            if (world.biome === 'ocean') {
              if (cell.block === 'seaweed' || cell.block === 'coral_reef' || cell.block === 'water') {
                a.targetX = clamp(tx + 0.25 + Math.random() * 0.5, 0.5, GRID_SIZE - 0.5);
                a.targetY = clamp(ty + 0.25 + Math.random() * 0.5, 0.5, GRID_SIZE - 0.5);
                a.state = cell.foodValue > 10 ? 'foraging' : 'wandering';
                foundFood = true;
                break;
              }
            } else if (cell.foodValue > 12) {
              a.targetX = clamp(tx + 0.25 + Math.random() * 0.5, 0.5, GRID_SIZE - 0.5);
              a.targetY = clamp(ty + 0.25 + Math.random() * 0.5, 0.5, GRID_SIZE - 0.5);
              a.state = 'foraging';
              foundFood = true;
              break;
            }
          }
          if (!foundFood) {
            a.targetX = 0.6 + Math.random() * (GRID_SIZE - 1.2);
            a.targetY = 0.6 + Math.random() * (GRID_SIZE - 1.2);
            a.state = 'wandering';
          }
        }
      } else {
        // Insect or resting carnivore roams across the entire map
        a.targetX = 0.6 + Math.random() * (GRID_SIZE - 1.2);
        a.targetY = 0.6 + Math.random() * (GRID_SIZE - 1.2);
        a.state = a.category === 'insect' ? 'foraging' : 'wandering';
      }
    }

    const dx = a.targetX - a.x;
    const dy = a.targetY - a.y;
    const len = Math.hypot(dx, dy);
    if (len > 0.05) {
      const baseSpeed =
        a.state === 'fleeing'
          ? 1.9
          : a.state === 'hunting'
          ? 1.5
          : a.category === 'insect'
          ? 1.35
          : 0.95;
      const step = Math.min(len, baseSpeed * dtSeconds * moveFactor);
      a.vx = (dx / len) * step;
      a.vy = (dy / len) * step;
      a.x = clamp(a.x + a.vx, 0.4, GRID_SIZE - 0.4);
      a.y = clamp(a.y + a.vy, 0.4, GRID_SIZE - 0.4);
      if (Math.abs(a.vx) > 0.001) {
        a.facing = a.vx >= 0 ? 1 : -1;
      }
    }
  }

  // Pairwise soft separation so animals don't overlap in a tight blob and stay countable at a glance
  const minSep = 0.78;
  for (let i = 0; i < world.animals.length; i++) {
    const a = world.animals[i];
    for (let j = i + 1; j < world.animals.length; j++) {
      const b = world.animals[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d < minSep) {
        const angle = d > 0.001 ? Math.atan2(dy, dx) : (i * 2.39996 + j) % (Math.PI * 2);
        const push = (minSep - d) * 0.35;
        const px = Math.cos(angle) * push;
        const py = Math.sin(angle) * push;
        a.x = clamp(a.x - px, 0.4, GRID_SIZE - 0.4);
        a.y = clamp(a.y - py, 0.4, GRID_SIZE - 0.4);
        b.x = clamp(b.x + px, 0.4, GRID_SIZE - 0.4);
        b.y = clamp(b.y + py, 0.4, GRID_SIZE - 0.4);
      }
    }
  }
}

export function stepOneDay(world: WorldState): {
  outcome: 'ongoing' | 'victory' | 'identity_lost' | 'extinction';
  newlyCompletedHiddenQuests: string[];
} {
  world.day += 1;
  world.handsOffDays += 1;

  // Reset daily rain limit in desert
  if (world.biome === 'desert') {
    world.charges.rainDailyRemaining = 1;
  }

  // 1. Compute scale-independent environmental target from 10x10 block composition
  let sumTempDelta = 0;
  let sumHumidityDelta = 0;
  let sumThirdDelta = 0;
  let waterCount = 0;
  let plantCount = 0;
  let soilCount = 0;
  let sandCount = 0;
  let shadeCount = 0;
  let coralOrSeaweedCount = 0;

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const cell = world.grid[y][x];
      const def = BLOCKS[cell.block];
      sumTempDelta += def.tempDelta;
      sumHumidityDelta += def.humidityDelta;
      sumThirdDelta += def.thirdMetricDelta;

      if (cell.block === 'water' || cell.block === 'deep_water') waterCount += 1;
      if (def.category === 'plant') plantCount += 1;
      if (cell.block === 'soil') soilCount += 1;
      if (cell.block === 'sand') sandCount += 1;
      if (def.providesShade) shadeCount += 1;
      if (cell.block === 'seaweed' || cell.block === 'coral_reef' || cell.block === 'clam_bed') {
        coralOrSeaweedCount += 1;
      }

      // Plant regrowth accelerated by 상하좌우 moisture!
      if (def.category === 'plant') {
        const moistureFactor = 0.6 + (cell.moisture / 100) * 1.4;
        cell.foodValue = clamp(cell.foodValue + 14 * moistureFactor, 0, 100);
      }
    }
  }

  // Natural plant spread onto moist empty/soil/sand tiles adjacent to existing plants
  if (Math.random() < 0.72) {
    const dirs = [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ];
    for (let attempt = 0; attempt < 4; attempt++) {
      const rx = Math.floor(Math.random() * GRID_SIZE);
      const ry = Math.floor(Math.random() * GRID_SIZE);
      const targetCell = world.grid[ry][rx];
      const canGrowOn =
        targetCell.block === 'soil' ||
        (world.biome === 'desert' && targetCell.block === 'sand' && targetCell.moisture >= 24) ||
        (world.biome === 'ocean' && targetCell.block === 'shoal');

      if (!canGrowOn || targetCell.moisture < 18) continue;

      let neighborPlant: BlockType | null = null;
      for (const [dx, dy] of dirs) {
        const nx = rx + dx;
        const ny = ry + dy;
        if (nx >= 0 && nx < GRID_SIZE && ny >= 0 && ny < GRID_SIZE) {
          const nb = world.grid[ny][nx].block;
          if (BLOCKS[nb].category === 'plant') {
            neighborPlant = nb;
            break;
          }
        }
      }
      if (neighborPlant && Math.random() < targetCell.moisture / 160) {
        targetCell.block = neighborPlant;
        targetCell.foodValue = BLOCKS[neighborPlant].foodYield * 0.65;
        computeNeighborInteractions(world.grid, world.biome);
        break;
      }
    }
  }

  const cfg = BIOME_CONFIGS[world.biome];
  const totalCells = GRID_SIZE * GRID_SIZE;
  const waterRatio = waterCount / totalCells;
  const plantRatio = plantCount / totalCells;
  const soilRatio = soilCount / totalCells;
  const sandRatio = sandCount / totalCells;
  const shadeRatio = shadeCount / totalCells;
  const oceanBioRatio = coralOrSeaweedCount / totalCells;
  const avgTempDelta = sumTempDelta / totalCells;
  const avgHumDelta = sumHumidityDelta / totalCells;
  const avgThirdDelta = sumThirdDelta / totalCells;

  let targetTemp = 25;
  let targetHum = 50;
  let targetThird = 50;

  if (world.biome === 'desert') {
    targetTemp = clamp(45.5 - waterRatio * 34 - plantRatio * 14 - shadeRatio * 5 + sandRatio * 1.5 + avgTempDelta * 40, -2, 58);
    targetHum = clamp(6.5 + waterRatio * 75 + plantRatio * 28 + avgHumDelta * 60, 2, 99);
    targetThird = clamp(4.0 + waterRatio * 68 + plantRatio * 22 + avgThirdDelta * 60, 2, 99);
  } else if (world.biome === 'ocean') {
    targetTemp = clamp(29.0 - waterRatio * 15 - oceanBioRatio * 6 + avgTempDelta * 30, -2, 58);
    targetHum = clamp(56.0 + waterRatio * 42 + oceanBioRatio * 16 + avgHumDelta * 40, 2, 99);
    targetThird = clamp(22.0 + waterRatio * 48 + oceanBioRatio * 55 + avgThirdDelta * 50, 2, 99);
  } else {
    targetTemp = clamp(31.0 - waterRatio * 22 - plantRatio * 18 - shadeRatio * 5 + avgTempDelta * 35, -2, 58);
    targetHum = clamp(30.0 + waterRatio * 65 + plantRatio * 45 + avgHumDelta * 50, 2, 99);
    targetThird = clamp(20.0 + soilRatio * 22 + waterRatio * 35 + plantRatio * 55 + avgThirdDelta * 50, 2, 99);
  }

  // Active weather modifiers
  if (world.env.activeWeather) {
    const w = world.env.activeWeather;
    if (w.id === 'rain') {
      world.env.rainLushDays = Math.max(world.env.rainLushDays ?? 0, 5);
      targetTemp -= 3.5;
      targetHum += 10;
      targetThird += 8;
    } else if (w.id === 'snow') {
      targetTemp -= 7.5;
      targetHum += 5;
    } else if (w.id === 'sun') {
      targetTemp += 5.0;
      targetHum -= 9;
    } else if (w.id === 'sandstorm') {
      targetTemp += 6.0;
      targetHum -= 12;
      targetThird -= 7;
    } else if (w.id === 'ocean_current') {
      targetTemp = targetTemp * 0.7 + 18 * 0.3;
      targetThird += 18;
    } else if (w.id === 'plankton_bloom') {
      world.env.planktonLevel = clamp(world.env.planktonLevel + 8, 0, 100);
    }

    w.remainingDays -= 1;
    if (w.remainingDays <= 0) {
      world.env.activeWeather = null;
    }
  } else if ((world.env.rainLushDays ?? 0) > 0) {
    world.env.rainLushDays = Math.max(0, (world.env.rainLushDays ?? 0) - 1);
  }

  // Smooth drift toward equilibrium (indirect adjustment!)
  world.env.temperature = Number(
    (world.env.temperature + (targetTemp - world.env.temperature) * 0.22).toFixed(2)
  );
  world.env.humidity = Number(
    (world.env.humidity + (targetHum - world.env.humidity) * 0.22).toFixed(2)
  );
  world.env.thirdMetric = Number(
    (world.env.thirdMetric + (targetThird - world.env.thirdMetric) * 0.22).toFixed(2)
  );

  const diffCfg = DIFFICULTY_CONFIGS[world.difficulty];

  // Ocean plankton natural balance scaled for 10x10 (auto-sustained in beginner mode)
  if (world.biome === 'ocean') {
    if (diffCfg.simplifyPlankton) {
      world.env.planktonLevel = 75;
    } else {
      const targetPlankton = clamp(18 + oceanBioRatio * 180 + waterRatio * 40, 5, 95);
      world.env.planktonLevel = clamp(
        world.env.planktonLevel + (targetPlankton - world.env.planktonLevel) * 0.14,
        0,
        100
      );
    }
  }

  // 2. Identity bounds check (criteria count & driftLimitDays scaled by difficulty)
  const driftLimit = diffCfg.driftLimitDays;
  const inBounds = isEnvironmentWithinHiddenRules(world);
  world.env.isIdentityOutOfBounds = !inBounds;
  if (!inBounds) {
    world.env.identityDriftDays += 1;
  } else {
    world.env.identityDriftDays = Math.max(0, world.env.identityDriftDays - 1);
  }

  if (world.env.identityDriftDays >= driftLimit) {
    world.lastOutcome = 'identity_lost';
    world.lastCollapseReason = `${cfg.name} 고유의 환경 기준을 ${driftLimit}일 연속 벗어나 다른 생태계로 변질되었습니다.`;
    recordSnapshot(world);
    return { outcome: 'identity_lost', newlyCompletedHiddenQuests: [] };
  }

  // 3. Animal Ecology: Foraging, Predation, Reproduction, Natural & Starvation Deaths
  const envPenalty = (inBounds ? 0 : 7) * diffCfg.envPenaltyMultiplier;
  const drainScale = diffCfg.animalEnergyDrainScale;
  const eatenHerbivoreIds = new Set<string>();
  const newbornAnimals: AnimalEntity[] = [];

  // Process herbivores & insects first
  for (const a of world.animals) {
    a.ageDays += 1;
    a.reproduceCooldown = Math.max(0, a.reproduceCooldown - 1);

    if (a.category === 'herbivore') {
      // Forage from current or adjacent tile, or plankton in Ocean
      const gx = clamp(Math.floor(a.x), 0, GRID_SIZE - 1);
      const gy = clamp(Math.floor(a.y), 0, GRID_SIZE - 1);
      const cell = world.grid[gy][gx];
      let ate = false;

      if (cell.foodValue >= 6) {
        const take = Math.min(cell.foodValue, 12);
        cell.foodValue -= take;
        a.energy = clamp(a.energy + 22, 0, 100);
        ate = true;
      } else if (world.biome === 'ocean' && (diffCfg.simplifyPlankton || world.env.planktonLevel > 12)) {
        if (!diffCfg.simplifyPlankton) {
          world.env.planktonLevel = clamp(world.env.planktonLevel - 0.35, 0, 100);
        }
        a.energy = clamp(a.energy + 18, 0, 100);
        ate = true;
      } else if (plantCount > 0 && Math.random() < Math.min(0.95, 0.45 + plantCount / 14)) {
        a.energy = clamp(a.energy + 15, 0, 100);
        ate = true;
      }

      if (!ate) {
        a.energy -= (13 + envPenalty) * drainScale;
      } else {
        a.energy -= (4.5 + envPenalty * 0.5) * drainScale;
      }
    } else if (a.category === 'insect') {
      const forestSupport = plantCount >= 5;
      if (forestSupport) {
        a.energy = clamp(a.energy + 12 - envPenalty * 0.4, 0, 100);
      } else {
        a.energy -= (13 + envPenalty) * drainScale;
      }
    }
  }

  // Process carnivores: 1 carnivore eats 1 herbivore per predationIntervalDays (2d, or 3d in beginner)
  const availableHerbivores = world.animals.filter((a) => a.category === 'herbivore');
  for (const c of world.animals) {
    if (c.category !== 'carnivore') continue;
    c.daysSinceMeal += 1;

    const remainingHerbivores = availableHerbivores.length - eatenHerbivoreIds.size;
    const effectiveInterval =
      world.difficulty !== 'expert' && remainingHerbivores <= 2
        ? diffCfg.predationIntervalDays + 1
        : diffCfg.predationIntervalDays;

    if (c.daysSinceMeal >= effectiveInterval) {
      // Find a living herbivore not yet eaten today
      let prey: AnimalEntity | null = null;
      let bestDist = Infinity;
      for (const h of availableHerbivores) {
        if (eatenHerbivoreIds.has(h.id)) continue;
        const d = Math.hypot(h.x - c.x, h.y - c.y);
        if (d < bestDist) {
          bestDist = d;
          prey = h;
        }
      }
      if (prey) {
        eatenHerbivoreIds.add(prey.id);
        c.daysSinceMeal = 0;
        c.energy = clamp(c.energy + 42 - envPenalty * 0.4, 0, 100);
        world.predationCount += 1;
      } else {
        // No herbivore available to eat!
        c.energy -= (14 + envPenalty) * drainScale;
      }
    } else {
      c.energy -= (4.5 + envPenalty * 0.4) * drainScale;
    }
  }

  // Mortality & Reproduction pass
  const surviving: AnimalEntity[] = [];
  for (const a of world.animals) {
    if (eatenHerbivoreIds.has(a.id)) continue;

    // Natural lifespan death (자연사)
    if (a.ageDays >= a.maxAgeDays) {
      world.naturalDeathCount += 1;
      continue;
    }
    // Starvation or harsh environment death (폐사)
    if (a.energy <= 0) {
      world.starveDeathCount += 1;
      continue;
    }

    surviving.push(a);
  }

  // Natural Reproduction (자연 번식):
  // - 초식동물 & 곤충: 2일에 1번, 2마리당 1마리
  // - 육식동물: 6일에 1번, 2마리당 1마리
  if (inBounds) {
    const aliveCounts = {
      herbivore: surviving.filter((a) => a.category === 'herbivore').length,
      carnivore: surviving.filter((a) => a.category === 'carnivore').length,
      insect: surviving.filter((a) => a.category === 'insect').length,
    };

    const spawnOffspring = (parent: AnimalEntity) => {
      const child = createCreature(
        parent.species,
        parent.category,
        parent.x + (Math.random() - 0.5) * 1.4,
        parent.y + (Math.random() - 0.5) * 1.4
      );
      child.ageDays = 0;
      newbornAnimals.push(child);
      world.birthCount += 1;
    };

    if (world.day % 2 === 0) {
      const herbFoodOk =
        world.biome === 'ocean'
          ? plantCount > 0 || diffCfg.simplifyPlankton || world.env.planktonLevel > 12
          : plantCount > 0;
      if (herbFoodOk) {
        const eligibleHerbivores = surviving.filter(
          (a) => a.category === 'herbivore' && a.energy >= 45 && a.ageDays >= 2
        );
        const herbPairs = Math.floor(eligibleHerbivores.length / 2);
        const maxHerb = Math.min(
          cfg.targetBalance.herbivoreMax,
          Math.max(
            12,
            Math.floor(plantCount * 2.0) +
              (world.biome === 'ocean' ? Math.floor(world.env.planktonLevel * 0.3) : 0)
          )
        );
        const herbBirths = Math.min(herbPairs, Math.max(0, maxHerb - aliveCounts.herbivore));
        for (let i = 0; i < herbBirths; i++) {
          const parent = eligibleHerbivores[i * 2];
          parent.reproduceCooldown = 2;
          spawnOffspring(parent);
        }
      }

      if (world.biome === 'forest' && plantCount >= 3) {
        const eligibleInsects = surviving.filter(
          (a) => a.category === 'insect' && a.energy >= 45 && a.ageDays >= 2
        );
        const insectPairs = Math.floor(eligibleInsects.length / 2);
        const maxIns = Math.min(
          cfg.targetBalance.insectMax ?? 45,
          Math.max(10, Math.floor(plantCount * 1.8))
        );
        const insectBirths = Math.min(insectPairs, Math.max(0, maxIns - aliveCounts.insect));
        for (let i = 0; i < insectBirths; i++) {
          const parent = eligibleInsects[i * 2];
          parent.reproduceCooldown = 2;
          spawnOffspring(parent);
        }
      }
    }

    if (world.day % 6 === 0 && aliveCounts.herbivore >= 2) {
      const eligibleCarnivores = surviving.filter(
        (a) => a.category === 'carnivore' && a.energy >= 45 && a.ageDays >= 2
      );
      const carnPairs = Math.floor(eligibleCarnivores.length / 2);
      const maxCarn = Math.min(
        cfg.targetBalance.carnivoreMax,
        Math.max(4, Math.floor(aliveCounts.herbivore / 2.5))
      );
      const carnBirths = Math.min(carnPairs, Math.max(0, maxCarn - aliveCounts.carnivore));
      for (let i = 0; i < carnBirths; i++) {
        const parent = eligibleCarnivores[i * 2];
        parent.reproduceCooldown = 6;
        spawnOffspring(parent);
      }
    }
  }

  world.animals = [...surviving, ...newbornAnimals];

  // 4. Total Extinction Check ("모든 동물이 멸종하면 게임오버")
  if (world.hasHadAnimals && world.animals.length === 0) {
    world.lastOutcome = 'extinction';
    world.lastCollapseReason = '세계에 서식하던 모든 동물이 멸종했습니다.';
    recordSnapshot(world);
    return { outcome: 'extinction', newlyCompletedHiddenQuests: [] };
  }

  // 5. Evaluate Quests & Hidden Quests
  evaluateQuests(world);
  const newlyCompletedHiddenQuests: string[] = [];
  const postCounts = countWorldEntities(world);

  if (world.totalBlocksPlaced >= 80) {
    newlyCompletedHiddenQuests.push('hq_architect_300');
  }
  if (world.handsOffDays >= 30 && inBounds) {
    newlyCompletedHiddenQuests.push('hq_hands_off_30');
  }
  if (
    world.biome === 'desert' &&
    inBounds &&
    postCounts.waterBlocks >= 6 &&
    postCounts.plants >= 15
  ) {
    newlyCompletedHiddenQuests.push('hq_desert_oasis');
  }
  if (
    world.biome === 'ocean' &&
    world.env.planktonLevel >= 80 &&
    postCounts.plants >= 12
  ) {
    newlyCompletedHiddenQuests.push('hq_ocean_bloom');
  }
  if (
    world.biome === 'forest' &&
    postCounts.insects >= 6 &&
    postCounts.herbivores >= 6 &&
    postCounts.carnivores >= 4
  ) {
    newlyCompletedHiddenQuests.push('hq_forest_harmony');
  }

  // 6. Victory Evaluation (Setting 6)
  const tb = cfg.targetBalance;
  const requiredAlive =
    postCounts.herbivores > 0 &&
    postCounts.carnivores > 0 &&
    (world.biome !== 'forest' || postCounts.insects > 0);

  const populationBalanced =
    postCounts.herbivores >= tb.herbivoreMin &&
    postCounts.herbivores <= tb.herbivoreMax &&
    postCounts.carnivores >= tb.carnivoreMin &&
    postCounts.carnivores <= tb.carnivoreMax &&
    (world.biome !== 'forest' ||
      (postCounts.insects >= (tb.insectMin ?? 0) &&
        postCounts.insects <= (tb.insectMax ?? 99)));

  if (inBounds && requiredAlive && populationBalanced) {
    world.balanceStreakDays += 1;
  } else {
    world.balanceStreakDays = Math.max(0, world.balanceStreakDays - 2);
  }

  recordSnapshot(world);

  if (
    !world.isEndlessWatch &&
    inBounds &&
    requiredAlive &&
    populationBalanced &&
    world.balanceStreakDays >= diffCfg.balanceStreakTarget &&
    world.handsOffDays >= diffCfg.handsOffTarget
  ) {
    world.lastOutcome = 'victory';
    world.lastCollapseReason =
      `관리자의 개입 없이 ${diffCfg.handsOffTarget}일 이상 생태계 정체성과 모든 생물군의 균형을 완벽히 유지했습니다!`;
    return { outcome: 'victory', newlyCompletedHiddenQuests };
  }

  return { outcome: 'ongoing', newlyCompletedHiddenQuests };
}

// Isolated Sandbox simulation (미리 시뮬레이션) — outside world time does NOT pass!
export interface SandboxSimResult {
  days: number[];
  herbivores: number[];
  carnivores: number[];
  insects: number[];
  plants: number[];
  identityStable: boolean;
  collapseDay: number | null;
  summary: string;
}

export function runSandboxSimulation(
  params: SandboxParams,
  simDays = 60,
  difficulty: DifficultyMode = 'intermediate'
): SandboxSimResult {
  const cfg = BIOME_CONFIGS[params.biome];
  const diffCfg = DIFFICULTY_CONFIGS[difficulty];
  const rules = getEffectiveRules(params.biome, difficulty);

  const tempOk = params.temperature >= rules.tempMin && params.temperature <= rules.tempMax;
  const humOk = params.humidity >= rules.humidityMin && params.humidity <= rules.humidityMax;
  const thirdOk =
    !diffCfg.useThirdMetricRule ||
    (params.thirdMetric >= rules.thirdMin && params.thirdMetric <= rules.thirdMax);
  const envOk = tempOk && humOk && thirdOk;

  let h = params.herbivores;
  let c = params.carnivores;
  let ins = params.biome === 'forest' ? params.insects : 0;
  let plants = Math.round((params.plantDensity / 100) * 180);
  let plankton = diffCfg.simplifyPlankton ? 75 : params.planktonLevel;

  const days: number[] = [0];
  const herbivores: number[] = [h];
  const carnivores: number[] = [c];
  const insects: number[] = [ins];
  const plantArr: number[] = [plants];

  let driftDays = 0;
  let predAccum = 0;
  let collapseDay: number | null = null;
  let reason = '설정된 조건에서 생태계가 안정적으로 순환하고 있습니다.';

  for (let d = 1; d <= simDays; d++) {
    if (!envOk) {
      driftDays += 1;
      if (driftDays >= rules.driftLimitDays && collapseDay === null) {
        collapseDay = d;
        reason = `${cfg.name} 환경 기준 이탈이 ${rules.driftLimitDays}일 지속되어 생태계가 변질되었습니다.`;
      }
    }

    // Plant regeneration
    const plantRegen = envOk ? Math.max(1, Math.round(plants * 0.08)) : -Math.round(plants * 0.06);
    plants = clamp(plants + plantRegen - Math.round(h * 0.35), 0, 220);
    if (params.biome === 'ocean') {
      plankton = clamp(plankton + (envOk ? 2.5 : -4) - h * 0.25, 0, 100);
    }

    // Predation scaled accurately by difficulty predation interval
    predAccum += c / diffCfg.predationIntervalDays;
    const predated = Math.min(h, Math.floor(predAccum));
    predAccum -= predated;

    const herbFoodOk = plants >= h * 1.1 || (params.biome === 'ocean' && plankton > 20);
    let herbDelta = 0;
    if (!envOk || !herbFoodOk) {
      herbDelta = -Math.max(1, Math.round(h * 0.12 * diffCfg.animalEnergyDrainScale));
    } else if (d % 2 === 0) {
      // 2일에 한 번, 2마리당 1마리 번식
      const maxHerb = Math.min(cfg.targetBalance.herbivoreMax, Math.max(12, Math.round(plants * 0.6)));
      herbDelta = Math.min(Math.floor(h / 2), Math.max(0, maxHerb - h));
    }
    h = clamp(h + herbDelta - predated, 0, cfg.targetBalance.herbivoreMax);

    // Carnivore reproduction (6일에 2마리당 1마리) / starvation
    const carnFed = (c === 0 || h >= c) && envOk;
    let carnDelta = 0;
    if (!carnFed) {
      carnDelta = d % 4 === 0 ? -1 : 0;
    } else if (d % 6 === 0 && h >= 2) {
      const maxCarn = Math.min(cfg.targetBalance.carnivoreMax, Math.max(4, Math.floor(h / 2.5)));
      carnDelta = Math.min(Math.floor(c / 2), Math.max(0, maxCarn - c));
    }
    c = clamp(c + carnDelta, 0, cfg.targetBalance.carnivoreMax);

    if (params.biome === 'forest') {
      let insDelta = 0;
      if (!envOk || plants <= 15) {
        insDelta = -Math.max(1, Math.round(ins * 0.1 * diffCfg.animalEnergyDrainScale));
      } else if (d % 2 === 0) {
        const maxIns = Math.min(cfg.targetBalance.insectMax ?? 45, Math.max(10, Math.round(plants * 0.6)));
        insDelta = Math.min(Math.floor(ins / 2), Math.max(0, maxIns - ins));
      }
      ins = clamp(ins + insDelta, 0, cfg.targetBalance.insectMax ?? 45);
    }

    days.push(d);
    herbivores.push(h);
    carnivores.push(c);
    insects.push(ins);
    plantArr.push(plants);

    if (h + c + ins === 0 && collapseDay === null && (params.herbivores + params.carnivores + params.insects > 0)) {
      collapseDay = d;
      reason = `${d}일차에 모든 동물이 멸종했습니다.`;
    }
  }

  return {
    days,
    herbivores,
    carnivores,
    insects,
    plants: plantArr,
    identityStable: envOk && collapseDay === null,
    collapseDay,
    summary: reason,
  };
}
