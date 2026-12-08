import {
  BiomeId,
  BlockDefinition,
  BlockType,
  DifficultyMode,
  HiddenQuestDefinition,
  WeatherPowerId,
} from '../types/game';

export interface DifficultyConfig {
  id: DifficultyMode;
  label: string;
  badgeText: string;
  description: string;
  showCriteria: boolean;
  useThirdMetricRule: boolean;
  simplifyPlankton: boolean;
  rangePadding: number;
  driftLimitDays: number;
  envPenaltyMultiplier: number;
  animalEnergyDrainScale: number;
  reproduceBonus: number;
  predationIntervalDays: number;
  handsOffTarget: number;
  balanceStreakTarget: number;
}

export const DIFFICULTY_CONFIGS: Record<DifficultyMode, DifficultyConfig> = {
  beginner: {
    id: 'beginner',
    label: '초보',
    badgeText: '2기준(온도·습도) · 무개입 30일',
    description:
      '온도·습도 2가지 기준만 판정하며 기준이 공개됩니다. 생물이 쉽게 번성하고 무개입 30일이면 완주합니다.',
    showCriteria: true,
    useThirdMetricRule: false,
    simplifyPlankton: true,
    rangePadding: 4,
    driftLimitDays: 8,
    envPenaltyMultiplier: 0.5,
    animalEnergyDrainScale: 0.55,
    reproduceBonus: 0.16,
    predationIntervalDays: 3,
    handsOffTarget: 30,
    balanceStreakTarget: 6,
  },
  intermediate: {
    id: 'intermediate',
    label: '중수',
    badgeText: '3기준 · 무개입 60일',
    description:
      '온도·습도·토양(순환도) 3가지 기준이 비공개로 적용됩니다. 무개입 60일을 버티면 자립 생태계가 완성됩니다.',
    showCriteria: false,
    useThirdMetricRule: true,
    simplifyPlankton: false,
    rangePadding: 1,
    driftLimitDays: 6,
    envPenaltyMultiplier: 0.8,
    animalEnergyDrainScale: 0.72,
    reproduceBonus: 0.08,
    predationIntervalDays: 2,
    handsOffTarget: 60,
    balanceStreakTarget: 10,
  },
  expert: {
    id: 'expert',
    label: '고수',
    badgeText: '3기준 비공개 · 무개입 100일',
    description:
      '표준 3가지 기준 비공개에 무개입 100일에 도전합니다. 생태계 원리에 익숙해지면 누구나 공략할 수 있습니다.',
    showCriteria: false,
    useThirdMetricRule: true,
    simplifyPlankton: false,
    rangePadding: 0,
    driftLimitDays: 4,
    envPenaltyMultiplier: 1.0,
    animalEnergyDrainScale: 0.85,
    reproduceBonus: 0.04,
    predationIntervalDays: 2,
    handsOffTarget: 100,
    balanceStreakTarget: 15,
  },
};

export function getEffectiveRules(biome: BiomeId, difficulty: DifficultyMode) {
  const base = BIOME_CONFIGS[biome].hiddenRules;
  const pad = DIFFICULTY_CONFIGS[difficulty].rangePadding;
  return {
    tempMin: Number((base.tempMin - pad).toFixed(1)),
    tempMax: Number((base.tempMax + pad).toFixed(1)),
    humidityMin: Math.max(0, Number((base.humidityMin - pad).toFixed(1))),
    humidityMax: Math.min(100, Number((base.humidityMax + pad).toFixed(1))),
    thirdMin: Math.max(0, Number((base.thirdMin - pad).toFixed(1))),
    thirdMax: Math.min(100, Number((base.thirdMax + pad).toFixed(1))),
    driftLimitDays: DIFFICULTY_CONFIGS[difficulty].driftLimitDays,
  };
}

export interface BiomeConfig {
  id: BiomeId;
  name: string;
  subtitle: string;
  collapsedStory: string;
  accentHex: string;
  accentBgClass: string;
  accentTextClass: string;
  thirdMetricName: string;
  thirdMetricUnit: string;
  imagePath: string;
  baseTerrain: BlockType;
  allowedWeather: WeatherPowerId[];
  hiddenUnlockPool: BlockType[];
  // Hidden identity criteria (NEVER displayed directly in UI!)
  hiddenRules: {
    tempMin: number;
    tempMax: number;
    humidityMin: number;
    humidityMax: number;
    thirdMin: number;
    thirdMax: number;
    driftLimitDays: number;
  };
  initialCollapsedEnv: {
    temperature: number;
    humidity: number;
    thirdMetric: number;
    planktonLevel: number;
  };
  targetBalance: {
    herbivoreMin: number;
    herbivoreMax: number;
    carnivoreMin: number;
    carnivoreMax: number;
    insectMin?: number;
    insectMax?: number;
  };
}

export const BIOME_CONFIGS: Record<BiomeId, BiomeConfig> = {
  desert: {
    id: 'desert',
    name: '사막',
    subtitle: '건조한 모래와 오아시스의 균형',
    collapsedStory:
      '끝없는 열풍으로 모든 오아시스가 메말라 버린 죽음의 사막입니다. 사막 고유의 건조한 정체성을 잃지 않으면서도, 작은 수분과 식물, 생명의 연쇄를 되살려야 합니다.',
    accentHex: '#D97706',
    accentBgClass: 'bg-amber-600',
    accentTextClass: 'text-amber-400',
    thirdMetricName: '토양 수분',
    thirdMetricUnit: '%',
    imagePath: '/src/assets/images/biome_desert_1796117119623.jpg',
    baseTerrain: 'sand',
    allowedWeather: ['rain', 'sandstorm', 'sun'],
    hiddenUnlockPool: ['gravel', 'date_palm', 'sandstone'],
    hiddenRules: {
      tempMin: 26,
      tempMax: 44,
      humidityMin: 10,
      humidityMax: 36,
      thirdMin: 6,
      thirdMax: 32,
      driftLimitDays: 5,
    },
    initialCollapsedEnv: {
      temperature: 47.5,
      humidity: 6.0,
      thirdMetric: 2.5,
      planktonLevel: 0,
    },
    targetBalance: {
      herbivoreMin: 3,
      herbivoreMax: 42,
      carnivoreMin: 1,
      carnivoreMax: 14,
    },
  },
  ocean: {
    id: 'ocean',
    name: '바다',
    subtitle: '해류와 플랑크톤이 순환하는 심해',
    collapsedStory:
      '해류가 멈추고 수온이 치솟아 백화 현상이 퍼진 침묵의 바다입니다. 해수 순환과 플랑크톤, 해초 군락을 회복시켜 해양 먹이사슬을 자립시켜야 합니다.',
    accentHex: '#0284C7',
    accentBgClass: 'bg-sky-600',
    accentTextClass: 'text-sky-400',
    thirdMetricName: '해류 순환도',
    thirdMetricUnit: '%',
    imagePath: '/src/assets/images/biome_ocean_1796117118930.jpg',
    baseTerrain: 'water',
    allowedWeather: ['rain', 'ocean_current', 'plankton_bloom'],
    hiddenUnlockPool: ['clam_bed', 'seabed_rock', 'coral_reef'],
    hiddenRules: {
      tempMin: 11,
      tempMax: 25,
      humidityMin: 70,
      humidityMax: 98,
      thirdMin: 42,
      thirdMax: 96,
      driftLimitDays: 5,
    },
    initialCollapsedEnv: {
      temperature: 29.2,
      humidity: 64.0,
      thirdMetric: 28.0,
      planktonLevel: 12,
    },
    targetBalance: {
      herbivoreMin: 3,
      herbivoreMax: 42,
      carnivoreMin: 1,
      carnivoreMax: 14,
    },
  },
  forest: {
    id: 'forest',
    name: '숲',
    subtitle: '다양한 수목과 곤충이 공존하는 숲',
    collapsedStory:
      '벌목과 가뭄으로 흙이 갈라지고 나무가 사라진 황폐한 숲터입니다. 다양한 나무와 수로를 배치하고, 곤충·초식·육식 동물이 어우러지는 온대림을 재건해야 합니다.',
    accentHex: '#10B981',
    accentBgClass: 'bg-emerald-600',
    accentTextClass: 'text-emerald-400',
    thirdMetricName: '토양 비옥도',
    thirdMetricUnit: '%',
    imagePath: '/src/assets/images/biome_forest_1796117119270.jpg',
    baseTerrain: 'soil',
    allowedWeather: ['rain', 'snow', 'sun'],
    hiddenUnlockPool: ['mushroom', 'moss', 'bamboo'],
    hiddenRules: {
      tempMin: 12,
      tempMax: 27,
      humidityMin: 44,
      humidityMax: 80,
      thirdMin: 38,
      thirdMax: 95,
      driftLimitDays: 5,
    },
    initialCollapsedEnv: {
      temperature: 31.0,
      humidity: 33.0,
      thirdMetric: 24.0,
      planktonLevel: 0,
    },
    targetBalance: {
      herbivoreMin: 3,
      herbivoreMax: 44,
      carnivoreMin: 1,
      carnivoreMax: 14,
      insectMin: 2,
      insectMax: 45,
    },
  },
};

export const BLOCKS: Record<BlockType, BlockDefinition> = {
  empty: {
    id: 'empty',
    name: '메마른 공터',
    shortDesc: '생명이 자라기 힘든 황폐한 빈 타일',
    category: 'terrain',
    biomes: [],
    topColor: '#E5E1D8',
    sideColor: '#C8C2B6',
    accentColor: '#D6D0C4',
    elevation: 0,
    tempDelta: 0.03,
    humidityDelta: -0.02,
    thirdMetricDelta: -0.02,
    foodYield: 0,
  },
  soil: {
    id: 'soil',
    name: '땅 블록',
    shortDesc: '식물이 뿌리내릴 수 있는 기본 토양 (물 주변에서 비옥해짐)',
    category: 'terrain',
    biomes: ['forest', 'ocean'],
    topColor: '#8C6747',
    sideColor: '#66482F',
    accentColor: '#A67E5B',
    elevation: 1,
    tempDelta: 0,
    humidityDelta: 0.01,
    thirdMetricDelta: 0.04,
    foodYield: 0,
  },
  sand: {
    id: 'sand',
    name: '모래 블록',
    shortDesc: '사막의 기본 지형. 주변 열기를 보존하고 배수가 빠릅니다',
    category: 'terrain',
    biomes: ['desert'],
    topColor: '#ECC478',
    sideColor: '#C99B49',
    accentColor: '#F6D799',
    elevation: 1,
    tempDelta: 0.045,
    humidityDelta: -0.04,
    thirdMetricDelta: -0.02,
    foodYield: 0,
  },
  water: {
    id: 'water',
    name: '물 / 바다 블록',
    shortDesc: '주변 상하좌우 땅의 수분을 높이고 열기를 식혀줍니다',
    category: 'water',
    biomes: ['desert', 'ocean', 'forest'],
    topColor: '#259CE0',
    sideColor: '#1672A8',
    accentColor: '#6ED0FC',
    elevation: 0,
    tempDelta: -0.055,
    humidityDelta: 0.09,
    thirdMetricDelta: 0.07,
    foodYield: 0,
    providesWater: true,
  },
  deep_water: {
    id: 'deep_water',
    name: '심해 블록',
    shortDesc: '수온을 안정적으로 낮추고 해류 순환에 기여하는 깊은 바다',
    category: 'water',
    biomes: ['ocean'],
    topColor: '#135D8C',
    sideColor: '#0C3E61',
    accentColor: '#2E87BF',
    elevation: 0,
    tempDelta: -0.07,
    humidityDelta: 0.09,
    thirdMetricDelta: 0.09,
    foodYield: 0,
    providesWater: true,
  },
  grass: {
    id: 'grass',
    name: '풀 블록',
    shortDesc: '초식동물의 주식. 물 주변에서 빠르게 성장합니다',
    category: 'plant',
    biomes: ['desert', 'forest'],
    topColor: '#58B957',
    sideColor: '#3C883B',
    accentColor: '#88E077',
    elevation: 1,
    tempDelta: -0.015,
    humidityDelta: 0.03,
    thirdMetricDelta: 0.03,
    foodYield: 55,
  },
  rock: {
    id: 'rock',
    name: '바위 블록',
    shortDesc: '지형을 단단하게 지지하고 바람과 침식을 막아줍니다',
    category: 'mineral',
    biomes: ['desert', 'forest'],
    topColor: '#88929B',
    sideColor: '#5F6870',
    accentColor: '#AEB8C2',
    elevation: 2,
    tempDelta: 0.01,
    humidityDelta: 0,
    thirdMetricDelta: 0.01,
    foodYield: 0,
    providesShade: true,
  },
  cactus: {
    id: 'cactus',
    name: '선인장 블록',
    shortDesc: '수분을 저장하며 척박한 모래 위에서도 자라는 사막 식물',
    category: 'plant',
    biomes: ['desert'],
    topColor: '#48A84C',
    sideColor: '#2E7831',
    accentColor: '#76D47A',
    elevation: 2,
    tempDelta: -0.01,
    humidityDelta: 0.015,
    thirdMetricDelta: 0.02,
    foodYield: 42,
    providesShade: true,
  },
  desert_shrub: {
    id: 'desert_shrub',
    name: '사막 관목',
    shortDesc: '건조한 기후에 적응한 작은 덤불. 초식동물의 귀중한 먹이',
    category: 'plant',
    biomes: ['desert'],
    topColor: '#8CA84E',
    sideColor: '#637833',
    accentColor: '#B5D173',
    elevation: 1,
    tempDelta: -0.01,
    humidityDelta: 0.02,
    thirdMetricDelta: 0.02,
    foodYield: 48,
  },
  gravel: {
    id: 'gravel',
    name: '자갈 블록',
    shortDesc: '지표 증발을 줄여주는 거친 사막 자갈층',
    category: 'mineral',
    biomes: ['desert'],
    isHiddenUnlock: true,
    unlockBiome: 'desert',
    topColor: '#8B857C',
    sideColor: '#645F57',
    accentColor: '#ACA59B',
    elevation: 1,
    tempDelta: 0.015,
    humidityDelta: 0.01,
    thirdMetricDelta: 0.04,
    foodYield: 0,
  },
  date_palm: {
    id: 'date_palm',
    name: '대추야자 블록',
    shortDesc: '풍부한 열매와 그늘을 제공하는 오아시스의 상징',
    category: 'plant',
    biomes: ['desert'],
    isHiddenUnlock: true,
    unlockBiome: 'desert',
    topColor: '#2E8B57',
    sideColor: '#6D4C2F',
    accentColor: '#E3B23C',
    elevation: 2,
    tempDelta: -0.04,
    humidityDelta: 0.045,
    thirdMetricDelta: 0.05,
    foodYield: 85,
    providesShade: true,
  },
  sandstone: {
    id: 'sandstone',
    name: '사암 블록',
    shortDesc: '사막의 낮 열기를 서서히 식히고 밤 추위를 막아주는 암석',
    category: 'mineral',
    biomes: ['desert'],
    isHiddenUnlock: true,
    unlockBiome: 'desert',
    topColor: '#C98A4B',
    sideColor: '#9C632D',
    accentColor: '#E5AA6E',
    elevation: 2,
    tempDelta: 0.02,
    humidityDelta: -0.01,
    thirdMetricDelta: 0.03,
    foodYield: 0,
    providesShade: true,
  },
  shoal: {
    id: 'shoal',
    name: '모래톱 블록',
    shortDesc: '햇빛이 닿는 얕은 해저 지형. 수생 식물이 자라기 좋습니다',
    category: 'terrain',
    biomes: ['ocean'],
    topColor: '#C4B387',
    sideColor: '#998961',
    accentColor: '#DFCFA4',
    elevation: 1,
    tempDelta: 0.02,
    humidityDelta: 0.03,
    thirdMetricDelta: 0.02,
    foodYield: 0,
  },
  seaweed: {
    id: 'seaweed',
    name: '해초 블록',
    shortDesc: '바다 생물의 먹이이자 용존 산소와 순환을 돕는 수초',
    category: 'plant',
    biomes: ['ocean'],
    topColor: '#1F7A6E',
    sideColor: '#13534A',
    accentColor: '#45B5A5',
    elevation: 1,
    tempDelta: -0.025,
    humidityDelta: 0.06,
    thirdMetricDelta: 0.07,
    foodYield: 75,
    providesWater: true,
  },
  clam_bed: {
    id: 'clam_bed',
    name: '조개군락 블록',
    shortDesc: '바닷물을 정화하여 해류 순환과 생태 안정도를 높입니다',
    category: 'mineral',
    biomes: ['ocean'],
    isHiddenUnlock: true,
    unlockBiome: 'ocean',
    topColor: '#5C8AA1',
    sideColor: '#3E6275',
    accentColor: '#E8D5C4',
    elevation: 1,
    tempDelta: -0.02,
    humidityDelta: 0.05,
    thirdMetricDelta: 0.11,
    foodYield: 35,
    providesWater: true,
  },
  seabed_rock: {
    id: 'seabed_rock',
    name: '해저암석 블록',
    shortDesc: '해류를 분산시키고 어류의 은신처가 되는 바위 지대',
    category: 'mineral',
    biomes: ['ocean'],
    isHiddenUnlock: true,
    unlockBiome: 'ocean',
    topColor: '#3F5261',
    sideColor: '#2A3742',
    accentColor: '#677E91',
    elevation: 2,
    tempDelta: -0.03,
    humidityDelta: 0.04,
    thirdMetricDelta: 0.08,
    foodYield: 0,
    providesShade: true,
  },
  coral_reef: {
    id: 'coral_reef',
    name: '산호초 블록',
    shortDesc: '해양 생물의 천국. 플랑크톤과 순환도를 폭발적으로 끌어올립니다',
    category: 'plant',
    biomes: ['ocean'],
    isHiddenUnlock: true,
    unlockBiome: 'ocean',
    topColor: '#E06D77',
    sideColor: '#A84852',
    accentColor: '#FF9EAA',
    elevation: 2,
    tempDelta: -0.02,
    humidityDelta: 0.06,
    thirdMetricDelta: 0.13,
    foodYield: 85,
    providesWater: true,
  },
  pine: {
    id: 'pine',
    name: '소나무 블록',
    shortDesc: '사계절 푸른 침엽수. 서늘한 그늘과 곤충 서식지를 만듭니다',
    category: 'plant',
    biomes: ['forest'],
    topColor: '#235E40',
    sideColor: '#163F2B',
    accentColor: '#388A60',
    elevation: 2,
    tempDelta: -0.035,
    humidityDelta: 0.045,
    thirdMetricDelta: 0.05,
    foodYield: 55,
    providesShade: true,
  },
  willow: {
    id: 'willow',
    name: '버드나무 블록',
    shortDesc: '물가에서 가장 잘 자라며 주변 습도와 토양 비옥도를 크게 높입니다',
    category: 'plant',
    biomes: ['forest'],
    topColor: '#5C9140',
    sideColor: '#3E6529',
    accentColor: '#88C464',
    elevation: 2,
    tempDelta: -0.04,
    humidityDelta: 0.065,
    thirdMetricDelta: 0.07,
    foodYield: 65,
    providesShade: true,
  },
  oak: {
    id: 'oak',
    name: '참나무 블록',
    shortDesc: '풍성한 도토리와 잎사귀로 초식동물과 곤충을 모두 먹여 살립니다',
    category: 'plant',
    biomes: ['forest'],
    topColor: '#3D7A3B',
    sideColor: '#285227',
    accentColor: '#69AD5A',
    elevation: 2,
    tempDelta: -0.03,
    humidityDelta: 0.05,
    thirdMetricDelta: 0.075,
    foodYield: 75,
    providesShade: true,
  },
  mushroom: {
    id: 'mushroom',
    name: '버섯 블록',
    shortDesc: '유기물을 분해해 토양 비옥도를 높이고 곤충에게 먹이를 제공합니다',
    category: 'plant',
    biomes: ['forest'],
    isHiddenUnlock: true,
    unlockBiome: 'forest',
    topColor: '#B85442',
    sideColor: '#E5DCCB',
    accentColor: '#F6E8D7',
    elevation: 1,
    tempDelta: -0.015,
    humidityDelta: 0.04,
    thirdMetricDelta: 0.11,
    foodYield: 60,
  },
  moss: {
    id: 'moss',
    name: '이끼 블록',
    shortDesc: '지표의 수분을 오래 가두어 주변 식물의 성장을 촉진합니다',
    category: 'plant',
    biomes: ['forest'],
    isHiddenUnlock: true,
    unlockBiome: 'forest',
    topColor: '#4B823B',
    sideColor: '#345B29',
    accentColor: '#77B85E',
    elevation: 0,
    tempDelta: -0.02,
    humidityDelta: 0.07,
    thirdMetricDelta: 0.08,
    foodYield: 45,
  },
  bamboo: {
    id: 'bamboo',
    name: '대나무 블록',
    shortDesc: '빠르게 자라며 초식동물 먹이와 습도 유지에 탁월한 숲 식물',
    category: 'plant',
    biomes: ['forest'],
    isHiddenUnlock: true,
    unlockBiome: 'forest',
    topColor: '#69A83B',
    sideColor: '#487627',
    accentColor: '#98D966',
    elevation: 2,
    tempDelta: -0.035,
    humidityDelta: 0.055,
    thirdMetricDelta: 0.06,
    foodYield: 85,
    providesShade: true,
  },
};

export interface WeatherPowerInfo {
  id: WeatherPowerId;
  name: string;
  desc: string;
  effectSummary: string;
}

export const WEATHER_POWERS: Record<WeatherPowerId, WeatherPowerInfo> = {
  rain: {
    id: 'rain',
    name: '인공 강우',
    desc: '대기에 비를 내려 습도와 수분을 올리고 온도를 낮춥니다.',
    effectSummary: '습도 ↑ · 수분 ↑ · 온도 ↓',
  },
  snow: {
    id: 'snow',
    name: '인공 눈',
    desc: '서늘한 눈을 내려 온도를 크게 낮추고 증발을 늦춥니다.',
    effectSummary: '온도 ↓↓ · 습도 ↑',
  },
  sun: {
    id: 'sun',
    name: '강렬한 햇빛',
    desc: '구름을 걷어내어 온도를 올리고 과도한 습기를 말립니다.',
    effectSummary: '온도 ↑ · 습도 ↓',
  },
  sandstorm: {
    id: 'sandstorm',
    name: '모래폭풍',
    desc: '열풍을 일으켜 사막의 온도를 높이고 습기를 날려보냅니다.',
    effectSummary: '온도 ↑↑ · 습도 ↓↓',
  },
  ocean_current: {
    id: 'ocean_current',
    name: '해수 순환',
    desc: '심층 해류를 일으켜 수온을 안정시키고 순환도를 높입니다.',
    effectSummary: '순환도 ↑↑ · 수온 안정화',
  },
  plankton_bloom: {
    id: 'plankton_bloom',
    name: '플랑크톤 증식',
    desc: '해양 초식생물의 기초 먹이인 플랑크톤 밀도를 즉시 늘립니다.',
    effectSummary: '플랑크톤 ↑↑',
  },
};

export const HIDDEN_QUESTS: HiddenQuestDefinition[] = [
  {
    id: 'hq_first_collapse',
    title: '붕괴의 기록자',
    unlockedHint: '첫 번째 세계 붕괴(게임 오버)를 경험했습니다.',
  },
  {
    id: 'hq_architect_300',
    title: '세계를 빚는 손길',
    unlockedHint: '한 세계에서 블록을 80회 이상 직접 배치했습니다.',
  },
  {
    id: 'hq_hands_off_30',
    title: '침묵의 관조자',
    unlockedHint: '관리자 개입 없이 30일 이상 생태계를 유지했습니다.',
  },
  {
    id: 'hq_desert_oasis',
    title: '사막의 신기루',
    unlockedHint: '사막 정체성을 유지한 채 물 블록과 식물이 함께 오아시스를 이루었습니다.',
    biomeSpecific: 'desert',
  },
  {
    id: 'hq_ocean_bloom',
    title: '푸른 심장의 맥박',
    unlockedHint: '바다에서 플랑크톤 80% 이상과 해초 군락 12개 이상을 동시에 달성했습니다.',
    biomeSpecific: 'ocean',
  },
  {
    id: 'hq_forest_harmony',
    title: '생명의 교향곡',
    unlockedHint: '숲에서 곤충·초식·육식 동물이 모두 조화롭게 번성했습니다.',
    biomeSpecific: 'forest',
  },
];
