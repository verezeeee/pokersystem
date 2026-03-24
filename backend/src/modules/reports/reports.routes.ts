import { FastifyPluginAsync } from 'fastify';

export const reportsRoutes: FastifyPluginAsync = async (server) => {
  // GET /reports/rake?period=2026-03
  server.get<{ Querystring: { period?: string; tableId?: string } }>(
    '/rake',
    { preHandler: [server.authenticate] },
    async (request, reply) => {
      const caller = request.user;
      const { period, tableId } = request.query;

      // Parse period (YYYY-MM)
      let dateFilter: { gte?: Date; lt?: Date } = {};
      if (period) {
        const [year, month] = period.split('-').map(Number);
        if (!year || !month) {
          return reply.status(400).send({ error: 'Invalid period. Use YYYY-MM format.' });
        }
        dateFilter = {
          gte: new Date(year, month - 1, 1),
          lt: new Date(year, month, 1),
        };
      }

      const sessions = await server.prisma.session.findMany({
        where: {
          table: { clubId: caller.clubId, ...(tableId && { id: tableId }) },
          status: 'CLOSED',
          ...(period && { startTime: dateFilter }),
        },
        include: {
          table: { select: { id: true, name: true, bigBlind: true, smallBlind: true } },
          rakePot: true,
          transactions: { select: { type: true, amount: true } },
        },
        orderBy: { startTime: 'desc' },
      });

      const report = sessions.map((session) => {
        const buyins = session.transactions
          .filter((t) => t.type === 'BUYIN' || t.type === 'ADDON')
          .reduce((sum, t) => sum + Number(t.amount), 0);
        const cashouts = session.transactions
          .filter((t) => t.type === 'CASHOUT')
          .reduce((sum, t) => sum + Number(t.amount), 0);
        const rakeTotal = session.rakePot ? Number(session.rakePot.totalRake) : 0;

        return {
          sessionId: session.id,
          table: session.table,
          startTime: session.startTime,
          endTime: session.endTime,
          totalBuyins: buyins,
          totalCashouts: cashouts,
          totalRake: rakeTotal,
          netFlow: buyins - cashouts,
        };
      });

      const totals = report.reduce(
        (acc, r) => ({
          totalBuyins: acc.totalBuyins + r.totalBuyins,
          totalCashouts: acc.totalCashouts + r.totalCashouts,
          totalRake: acc.totalRake + r.totalRake,
        }),
        { totalBuyins: 0, totalCashouts: 0, totalRake: 0 },
      );

      return reply.send({
        period: period || 'all',
        clubId: caller.clubId,
        sessions: report,
        totals,
        sessionCount: report.length,
      });
    },
  );

  // GET /reports/sessions — list sessions with filters
  server.get<{ Querystring: { status?: string; tableId?: string } }>(
    '/sessions',
    { preHandler: [server.authenticate] },
    async (request, reply) => {
      const caller = request.user;
      const { status, tableId } = request.query;

      const sessions = await server.prisma.session.findMany({
        where: {
          table: { clubId: caller.clubId, ...(tableId && { id: tableId }) },
          ...(status && { status: status as 'OPEN' | 'CLOSED' }),
        },
        include: {
          table: { select: { id: true, name: true } },
          rakePot: true,
          _count: { select: { transactions: true } },
        },
        orderBy: { startTime: 'desc' },
        take: 50,
      });

      return reply.send(sessions);
    },
  );
};
