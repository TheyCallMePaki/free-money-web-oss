import { getEconomySettings } from "@/lib/economy-config";
import { prisma } from "@/lib/prisma";
import { economyTimezone } from "@/lib/time";
import { getTotalEnergy, WalletService } from "@/lib/wallet";

const service = new WalletService(prisma);
const dailyEnergyRefreshIntervalMs = 24 * 60 * 60 * 1000;

export class DailyEnergyService {
  constructor(private readonly walletService = service) {}

  refreshDailyBaseEnergyIfNeeded(userId: string, now = new Date()) {
    return this.walletService.runInTransaction(async (tx) => {
      const result = await this.walletService.refreshDailyBaseEnergyIfNeeded(tx, userId, now);

      return {
        claimed: result.refreshed,
        nextRefreshAt: getNextDailyBaseEnergyRefreshAt(result.wallet.lastDailyEnergyRefreshAt),
        nextResetAt: getNextDailyBaseEnergyRefreshAt(result.wallet.lastDailyEnergyRefreshAt),
        timezone: economyTimezone,
        wallet: result.wallet,
      };
    });
  }

  claimDailyEnergy(userId: string, now = new Date()) {
    return this.refreshDailyBaseEnergyIfNeeded(userId, now);
  }
}

export const dailyEnergyService = new DailyEnergyService();

export function claimDailyEnergy(userId: string, now = new Date()) {
  return dailyEnergyService.claimDailyEnergy(userId, now);
}

export function refreshDailyBaseEnergyIfNeeded(userId: string, now = new Date()) {
  return dailyEnergyService.refreshDailyBaseEnergyIfNeeded(userId, now);
}

export async function getWalletWithDailyEnergy(userId: string) {
  const result = await claimDailyEnergy(userId);
  const wallet = result.wallet;
  const settings = await getEconomySettings();

  return {
    ...result,
    energy: {
      baseEnergy: wallet.baseEnergy,
      bonusEnergy: wallet.bonusEnergy,
      currentEnergy: getTotalEnergy(wallet),
      dailyFreeEnergy: settings.dailyEnergy,
      energyShards: wallet.energyShardBalance,
      energyShardsPerEnergy: settings.energyShardsPerEnergy,
      extraEnergyEarnedToday: wallet.extraEnergyEarnedToday,
      maxUsableEnergy: settings.maxUsableEnergyPerDay,
      nextRefreshAt: result.nextRefreshAt,
      nextResetAt: result.nextResetAt,
      timezone: result.timezone,
    },
  };
}

function getNextDailyBaseEnergyRefreshAt(lastRefreshAt: Date) {
  return new Date(lastRefreshAt.getTime() + dailyEnergyRefreshIntervalMs);
}
