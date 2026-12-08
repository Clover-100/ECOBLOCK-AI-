export const GRID_SIZE = 10;

export type BiomeId = 'desert' | 'ocean' | 'forest';

export type DifficultyMode = 'beginner' | 'intermediate' | 'expert';

export type GameScreen = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER' | 'VICTORY';

export type BlockType =
  | 'empty'
  | 'soil'
  | 'sand'
  | 'water'
  | 'deep_water'
  | 'grass'
  | 'rock'
  | 'cactus'
  | 'desert_shrub'
  | 'gravel'
  | 'date_palm'
  | 'sandstone'
  | 'shoal'
  | 'seaweed'
  | 'clam_bed'
  | 'seabed_rock'
  | 'coral_reef'
  | 'pine'
  | 'willow'
  | 'oak'
  | 'mushroom'
  | 'moss'
  | 'bamboo';

export type BlockCategory = 'terrain' | 'water' | 'plant' | 'mineral';

export interface BlockDefinition {
  id: BlockType;
  name: string;
  shortDesc: string;
  category: BlockCategory;
  biomes: BiomeId[];
  isHiddenUnlock?: boolean;
  unlockBiome?: BiomeId;
  topColor: string;
  sideColor: string;
  accentColor: string;
  elevation: number; // 0 = water/flat, 1 = standard block, 2 = tall tree/rock
  tempDelta: number; // global heat contribution
  humidityDelta: number; // global humidity contribution
  thirdMetricDelta: number; // soil moisture / circulation / fertility contribution
  foodYield: number; // edible biomass for herbivores/insects
  providesShade?: boolean;
  providesWater?: boolean;
}

export interface TileCell {
  block: BlockType;
  moisture: number; // 0..100 computed via 상하좌우 neighbor interactions
  fertility: number; // 0..100
  foodValue: number; // 0..100 current plant biomass available
  localTempOffset: number; // micro-climate delta from neighbors
  synergyLabel: string; // human-readable 상하좌우 interaction note
  variant: number; // 0..3 visual seed
}

export type AnimalSpecies =
  | 'sheep'
  | 'deer'
  | 'tiger'
  | 'insect'
  | 'sea_turtle'
  | 'shark';

export type AnimalCategory = 'herbivore' | 'carnivore' | 'insect';

export type AnimalBehavior = 'wandering' | 'foraging' | 'hunting' | 'fleeing' | 'resting';

export interface AnimalEntity {
  id: string;
  species: AnimalSpecies;
  category: AnimalCategory;
  x: number; // continuous grid coordinate 0..29.99
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  energy: number; // 0..100
  ageDays: number;
  maxAgeDays: number;
  daysSinceMeal: number; // used for 1 carnivore per 2 days predation rule
  reproduceCooldown: number;
  state: AnimalBehavior;
  facing: 1 | -1;
}

export type WeatherPowerId =
  | 'rain'
  | 'snow'
  | 'sun'
  | 'sandstorm'
  | 'ocean_current'
  | 'plankton_bloom';

export interface ActiveWeather {
  id: WeatherPowerId;
  name: string;
  remainingDays: number;
}

export interface EnvironmentState {
  temperature: number; // °C
  humidity: number; // %
  thirdMetric: number; // % (Desert: 토양 수분, Ocean: 해류 순환도, Forest: 토양 비옥도)
  planktonLevel: number; // 0..100 (especially vital in Ocean)
  activeWeather: ActiveWeather | null;
  rainLushDays?: number;
  identityDriftDays: number;
  isIdentityOutOfBounds: boolean;
}

export interface DailySnapshot {
  day: number;
  temperature: number;
  humidity: number;
  thirdMetric: number;
  herbivores: number;
  carnivores: number;
  insects: number;
  plants: number;
}

export interface AdminCharges {
  introduceHerbivore: number;
  introduceCarnivore: number;
  introduceInsect: number;
  rainDailyRemaining: number; // Desert has 1/day limit
}

export interface QuestProgress {
  id: string;
  title: string;
  description: string;
  current: number;
  target: number;
  completed: boolean;
  rewardText: string;
}

export interface HiddenQuestDefinition {
  id: string;
  title: string;
  unlockedHint: string;
  biomeSpecific?: BiomeId;
}

export interface EventFeedItem {
  id: string;
  day: number;
  text: string;
  tone: 'neutral' | 'good' | 'warn';
}

export interface WorldState {
  biome: BiomeId;
  difficulty: DifficultyMode;
  day: number;
  dayAccumulator: number; // 0..1 fractional day progress
  handsOffDays: number; // consecutive days without any admin intervention
  balanceStreakDays: number; // consecutive days meeting population & identity balance
  totalBlocksPlaced: number;
  grid: TileCell[][];
  animals: AnimalEntity[];
  hasHadAnimals: boolean;
  env: EnvironmentState;
  charges: AdminCharges;
  quests: QuestProgress[];
  history: DailySnapshot[];
  events: EventFeedItem[];
  lastCollapseReason: string | null;
  lastOutcome: 'victory' | 'identity_lost' | 'extinction' | null;
  isEndlessWatch?: boolean;
  birthCount: number;
  naturalDeathCount: number;
  starveDeathCount: number;
  predationCount: number;
}

export interface RunRecord {
  id: string;
  timestamp: number;
  biome: BiomeId;
  difficulty?: DifficultyMode;
  outcome: 'victory' | 'identity_lost' | 'extinction';
  daysSurvived: number;
  handsOffDays: number;
  collapseReason: string;
  finalEnv: {
    temperature: number;
    humidity: number;
    thirdMetric: number;
  };
  finalPop: {
    herbivores: number;
    carnivores: number;
    insects: number;
    plants: number;
  };
  history: DailySnapshot[];
}

export interface PersistentArchive {
  records: RunRecord[];
  unlockedBlocks: BlockType[];
  completedHiddenQuests: string[];
  totalFailures: number;
  totalVictories: number;
  tutorialCompleted?: boolean;
}

export interface SandboxParams {
  biome: BiomeId;
  temperature: number;
  humidity: number;
  thirdMetric: number;
  herbivores: number;
  carnivores: number;
  insects: number;
  plantDensity: number; // 0..100%
  planktonLevel: number; // 0..100
}
