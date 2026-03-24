import { PrismaClient } from '@prisma/client';
import { z } from 'zod';

export const createTableSchema = z.object({
  name: z.string().min(2),
  smallBlind: z.number().int().positive(),
  bigBlind: z.number().int().positive(),
  rakePercent: z.number().min(0).max(100),
  maxPlayers: z.number().int().min(2).max(10).default(9),
});

export class TablesService {
  constructor(private prisma: PrismaClient) {}

  async findById(id: string) {
    return this.prisma.table.findUnique({
      where: { id },
      include: {
        sessions: {
          where: { status: 'OPEN' },
          take: 1,
          include: { _count: { select: { transactions: true } } },
        },
      },
    });
  }

  async startSession(tableId: string) {
    // Check table exists
    const table = await this.prisma.table.findUnique({ where: { id: tableId } });
    if (!table) throw new Error('Table not found');
    if (!table.isActive) throw new Error('Table is not active');

    // Check no open session exists
    const openSession = await this.prisma.session.findFirst({
      where: { tableId, status: 'OPEN' },
    });
    if (openSession) throw new Error('Table already has an open session');

    // Create session + rake pot
    const session = await this.prisma.session.create({
      data: {
        tableId,
        status: 'OPEN',
        rakePot: { create: { totalRake: 0 } },
      },
      include: { rakePot: true },
    });

    return session;
  }

  async stopSession(tableId: string) {
    const session = await this.prisma.session.findFirst({
      where: { tableId, status: 'OPEN' },
      include: {
        rakePot: true,
        transactions: {
          select: { type: true, amount: true },
        },
      },
    });

    if (!session) throw new Error('No open session for this table');

    // Calculate rake summary
    const buyins = session.transactions
      .filter((t) => t.type === 'BUYIN' || t.type === 'ADDON')
      .reduce((sum, t) => sum + Number(t.amount), 0);

    const cashouts = session.transactions
      .filter((t) => t.type === 'CASHOUT')
      .reduce((sum, t) => sum + Number(t.amount), 0);

    const closedSession = await this.prisma.session.update({
      where: { id: session.id },
      data: {
        status: 'CLOSED',
        endTime: new Date(),
      },
      include: { rakePot: true },
    });

    return {
      session: closedSession,
      summary: {
        totalBuyins: buyins,
        totalCashouts: cashouts,
        totalRake: session.rakePot ? Number(session.rakePot.totalRake) : 0,
        netFlow: buyins - cashouts,
      },
    };
  }
}
