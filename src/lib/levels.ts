export type LevelReward = {
  level: number;
  name: string;
  rewardPoints: number;
  rewardCoins: number;
  rewardBadge?: string;
  rewardProfileFrame?: string;
  rewardTitle?: string;
};

export const levelMilestones: LevelReward[] = [
  { level: 1, name: "Rookie", rewardCoins: 0, rewardPoints: 0, rewardTitle: "Rookie" },
  { level: 5, name: "Red Player", rewardBadge: "Red Player Badge", rewardCoins: 75, rewardPoints: 10 },
  {
    level: 10,
    name: "Black Challenger",
    rewardCoins: 150,
    rewardPoints: 15,
    rewardProfileFrame: "Black Challenger Frame",
  },
  { level: 20, name: "Elite", rewardCoins: 300, rewardPoints: 25, rewardTitle: "Elite" },
  { level: 35, name: "Master", rewardCoins: 600, rewardPoints: 35, rewardProfileFrame: "Master Frame" },
  { level: 50, name: "Legend", rewardCoins: 1000, rewardPoints: 50, rewardTitle: "Legend" },
];

export function calculateLevelFromXp(xp: number) {
  if (!Number.isFinite(xp) || xp <= 0) {
    return 1;
  }

  let level = 1;

  while (xp >= getXpRequiredForLevel(level + 1)) {
    level += 1;
  }

  return level;
}

export function getXpRequiredForLevel(level: number) {
  if (level <= 1) {
    return 0;
  }

  return ((level - 1) * level * 100);
}

export function getLevelName(level: number) {
  const current = [...levelMilestones].reverse().find((milestone) => level >= milestone.level);

  return current?.name ?? "Rookie";
}

export function getNextLevelProgress(xp: number) {
  const level = calculateLevelFromXp(xp);
  const currentLevelXp = getXpRequiredForLevel(level);
  const nextLevelXp = getXpRequiredForLevel(level + 1);
  const progress = nextLevelXp === currentLevelXp ? 100 : ((xp - currentLevelXp) / (nextLevelXp - currentLevelXp)) * 100;

  return {
    currentLevelXp,
    level,
    name: getLevelName(level),
    nextLevelXp,
    progress: Math.max(0, Math.min(100, progress)),
    xpToNextLevel: Math.max(0, nextLevelXp - xp),
  };
}
