import { BIOME_CONFIGS } from '../data/biomes';
import { BiomeId, BlockType, PersistentArchive, RunRecord } from '../types/game';

const STORAGE_KEY = 'ecoblock_persistent_archive_v1';

const DEFAULT_ARCHIVE: PersistentArchive = {
  records: [],
  unlockedBlocks: [],
  completedHiddenQuests: [],
  totalFailures: 0,
  totalVictories: 0,
  tutorialCompleted: false,
};

export function loadArchive(): PersistentArchive {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ARCHIVE };
    const parsed = JSON.parse(raw) as Partial<PersistentArchive>;
    const records = Array.isArray(parsed.records) ? parsed.records : [];
    const totalFailures = typeof parsed.totalFailures === 'number' ? parsed.totalFailures : 0;
    const totalVictories = typeof parsed.totalVictories === 'number' ? parsed.totalVictories : 0;
    const hasPlayedBefore = records.length > 0 || totalFailures > 0 || totalVictories > 0;
    return {
      records,
      unlockedBlocks: Array.isArray(parsed.unlockedBlocks) ? parsed.unlockedBlocks : [],
      completedHiddenQuests: Array.isArray(parsed.completedHiddenQuests)
        ? parsed.completedHiddenQuests
        : [],
      totalFailures,
      totalVictories,
      tutorialCompleted: Boolean(parsed.tutorialCompleted) || hasPlayedBefore,
    };
  } catch {
    return { ...DEFAULT_ARCHIVE };
  }
}

export function saveArchive(archive: PersistentArchive): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(archive));
  } catch {
    // Ignore storage quota errors silently
  }
}

export function appendRunRecord(
  archive: PersistentArchive,
  record: RunRecord
): PersistentArchive {
  const next: PersistentArchive = {
    ...archive,
    records: [record, ...archive.records].slice(0, 30),
    totalFailures:
      record.outcome !== 'victory' ? archive.totalFailures + 1 : archive.totalFailures,
    totalVictories:
      record.outcome === 'victory' ? archive.totalVictories + 1 : archive.totalVictories,
  };
  saveArchive(next);
  return next;
}

export function unlockRandomBlockForBiome(
  archive: PersistentArchive,
  biome: BiomeId
): { archive: PersistentArchive; unlockedBlock: BlockType | null } {
  const pool = BIOME_CONFIGS[biome].hiddenUnlockPool;
  const remaining = pool.filter((b) => !archive.unlockedBlocks.includes(b));
  const fallbackPool: BlockType[] = [
    ...BIOME_CONFIGS.desert.hiddenUnlockPool,
    ...BIOME_CONFIGS.ocean.hiddenUnlockPool,
    ...BIOME_CONFIGS.forest.hiddenUnlockPool,
  ].filter((b) => !archive.unlockedBlocks.includes(b));

  const candidates = remaining.length > 0 ? remaining : fallbackPool;
  if (candidates.length === 0) {
    return { archive, unlockedBlock: null };
  }
  const picked = candidates[Math.floor(Math.random() * candidates.length)];
  const next: PersistentArchive = {
    ...archive,
    unlockedBlocks: [...archive.unlockedBlocks, picked],
  };
  saveArchive(next);
  return { archive: next, unlockedBlock: picked };
}

export function markHiddenQuestCompleted(
  archive: PersistentArchive,
  questId: string,
  biome: BiomeId
): { archive: PersistentArchive; newlyUnlockedBlock: BlockType | null; isNewQuest: boolean } {
  if (archive.completedHiddenQuests.includes(questId)) {
    return { archive, newlyUnlockedBlock: null, isNewQuest: false };
  }
  const withQuest: PersistentArchive = {
    ...archive,
    completedHiddenQuests: [...archive.completedHiddenQuests, questId],
  };
  const { archive: finalArchive, unlockedBlock } = unlockRandomBlockForBiome(withQuest, biome);
  saveArchive(finalArchive);
  return {
    archive: finalArchive,
    newlyUnlockedBlock: unlockedBlock,
    isNewQuest: true,
  };
}

export function markTutorialCompleted(archive: PersistentArchive): PersistentArchive {
  if (archive.tutorialCompleted) return archive;
  const next: PersistentArchive = {
    ...archive,
    tutorialCompleted: true,
  };
  saveArchive(next);
  return next;
}
