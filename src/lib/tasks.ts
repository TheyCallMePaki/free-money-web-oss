import {
  CurrencyType,
  LedgerDirection,
  Prisma,
  TaskCompletionStatus,
  TaskStatus,
  type PrismaClient,
} from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { WalletService } from "@/lib/wallet";

type TaskDb = Pick<PrismaClient, "$transaction">;
type TaskTx = Prisma.TransactionClient;

const walletService = new WalletService(prisma);

export class TaskService {
  constructor(private readonly db: TaskDb = prisma) {}

  submitTask(userId: string, taskId: string) {
    return this.db.$transaction(
      async (tx) => {
        const task = await tx.task.findUnique({ where: { id: taskId } });

        if (!task || task.status !== TaskStatus.ACTIVE) {
          throw new Error("Task is not available.");
        }

        const existingPending = await tx.taskCompletion.findFirst({
          where: {
            status: TaskCompletionStatus.PENDING,
            taskId,
            userId,
          },
        });

        if (existingPending) {
          throw new Error("Task is already waiting for review.");
        }

        return tx.taskCompletion.create({
          data: {
            status: TaskCompletionStatus.PENDING,
            taskId,
            userId,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  approveCompletion(
    tx: TaskTx,
    input: {
      adminUserId: string;
      completionId: string;
      note?: string | null;
    },
  ) {
    return this.reviewCompletion(tx, {
      ...input,
      status: TaskCompletionStatus.APPROVED,
    });
  }

  rejectCompletion(
    tx: TaskTx,
    input: {
      adminUserId: string;
      completionId: string;
      note?: string | null;
    },
  ) {
    return this.reviewCompletion(tx, {
      ...input,
      status: TaskCompletionStatus.REJECTED,
    });
  }

  private async reviewCompletion(
    tx: TaskTx,
    input: {
      adminUserId: string;
      completionId: string;
      note?: string | null;
      status: typeof TaskCompletionStatus.APPROVED | typeof TaskCompletionStatus.REJECTED;
    },
  ) {
    const completion = await tx.taskCompletion.findUnique({
      include: { task: true },
      where: { id: input.completionId },
    });

    if (!completion) {
      throw new Error("Task completion was not found.");
    }

    if (completion.status !== TaskCompletionStatus.PENDING) {
      throw new Error("Task completion has already been reviewed.");
    }

    const reviewed = await tx.taskCompletion.update({
      data: {
        reviewedByAdminId: input.adminUserId,
        reviewNote: input.note,
        status: input.status,
      },
      where: { id: completion.id },
    });

    if (input.status === TaskCompletionStatus.APPROVED) {
      await this.applyTaskRewards(tx, completion.userId, completion.task, completion.id);
    }

    return reviewed;
  }

  private async applyTaskRewards(
    tx: TaskTx,
    userId: string,
    task: {
      rewardCoins: number;
      rewardEnergyShards: number;
      rewardPoints: number;
    },
    sourceId: string,
  ) {
    if (task.rewardPoints > 0) {
      await walletService.applyDelta(tx, {
        amount: task.rewardPoints,
        currencyType: CurrencyType.POINT,
        direction: LedgerDirection.CREDIT,
        reason: "TASK_REWARD",
        sourceId,
        sourceType: "TASK",
        userId,
      });
    }

    if (task.rewardCoins > 0) {
      await walletService.applyDelta(tx, {
        amount: task.rewardCoins,
        currencyType: CurrencyType.COIN,
        direction: LedgerDirection.CREDIT,
        reason: "TASK_REWARD",
        sourceId,
        sourceType: "TASK",
        userId,
      });
    }

    if (task.rewardEnergyShards > 0) {
      await walletService.applyDelta(tx, {
        amount: task.rewardEnergyShards,
        currencyType: CurrencyType.ENERGY_SHARD,
        direction: LedgerDirection.CREDIT,
        reason: "TASK_REWARD",
        sourceId,
        sourceType: "TASK",
        userId,
      });
    }
  }
}

export const taskService = new TaskService();
