import { PrismaClient, Prisma } from '@prisma/client';
import { z } from 'zod';


export const createTransactionSchema = z.object({
  playerId: z.string().uuid(),
  type: z.enum(['BUYIN', 'ADDON', 'CASHOUT', 'RAKE']),
  amount: z.number().positive(),
  notes: z.string().optional(),
  idempotencyKey: z.string().optional(),
});

export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;

export class TransactionsService {
  constructor(private prisma: PrismaClient) {}

  async createTransaction(sessionId: string, input: CreateTransactionInput) {
    // Check if session is open
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      include: { table: true },
    });

    if (!session) throw new Error('Session not found');
    if (session.status !== 'OPEN') throw new Error('Session is closed, cannot add transactions');

    // Idempotency check
    if (input.idempotencyKey) {
      const existing = await this.prisma.transaction.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (existing) return existing; // Already processed
    }

    // Check player belongs to same club
    const player = await this.prisma.player.findUnique({ where: { id: input.playerId } });
    if (!player || player.clubId !== session.table.clubId) {
      throw new Error('Player not found or does not belong to this club');
    }

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // Create transaction
      const transaction = await tx.transaction.create({
        data: {
          sessionId,
          playerId: input.playerId,
          type: input.type,
          amount: input.amount,
          notes: input.notes,
          idempotencyKey: input.idempotencyKey,
        },
        include: { player: { select: { id: true, name: true } } },
      });

      // Update player deposit balance
      if (input.type === 'BUYIN' || input.type === 'ADDON') {
        await tx.player.update({
          where: { id: input.playerId },
          data: { deposit: { increment: input.amount } },
        });
      } else if (input.type === 'CASHOUT') {
        await tx.player.update({
          where: { id: input.playerId },
          data: { deposit: { decrement: input.amount } },
        });
      } else if (input.type === 'RAKE') {
        // Accumulate rake in the rake pot
        const rakePot = await tx.rakePot.findUnique({ where: { sessionId } });
        if (rakePot) {
          await tx.rakePot.update({
            where: { sessionId },
            data: { totalRake: { increment: input.amount } },
          });
        }
      }

      return transaction;
    });
  }

  async getSessionTransactions(sessionId: string) {
    return this.prisma.transaction.findMany({
      where: { sessionId },
      include: { player: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  async getSessionSummary(sessionId: string) {
    const transactions = await this.prisma.transaction.findMany({
      where: { sessionId },
    });

    const summary = {
      totalBuyins: 0,
      totalAddons: 0,
      totalCashouts: 0,
      totalRake: 0,
    };

    for (const t of transactions) {
      const amount = Number(t.amount);
      if (t.type === 'BUYIN') summary.totalBuyins += amount;
      else if (t.type === 'ADDON') summary.totalAddons += amount;
      else if (t.type === 'CASHOUT') summary.totalCashouts += amount;
      else if (t.type === 'RAKE') summary.totalRake += amount;
    }

    const rakePot = await this.prisma.rakePot.findUnique({ where: { sessionId } });

    return {
      ...summary,
      totalIn: summary.totalBuyins + summary.totalAddons,
      rakePotTotal: rakePot ? Number(rakePot.totalRake) : 0,
      netToPlayers: summary.totalBuyins + summary.totalAddons - summary.totalCashouts - summary.totalRake,
    };
  }
}
