import { FastifyPluginAsync } from 'fastify';
import { TransactionsService, createTransactionSchema } from './transactions.service';
import { AuditService } from '../audit/audit.service';

export const transactionsRoutes: FastifyPluginAsync = async (server) => {
  const txService = new TransactionsService(server.prisma);
  const auditService = new AuditService(server.prisma);

  // POST /sessions/:sessionId/transactions
  server.post<{ Params: { sessionId: string } }>(
    '/:sessionId/transactions',
    { preHandler: [server.authenticate] },
    async (request, reply) => {
      const caller = request.user;
      if (!['OWNER', 'MANAGER', 'DEALER'].includes(caller.role)) {
        return reply.status(403).send({ error: 'Forbidden' });
      }

      try {
        const input = createTransactionSchema.parse(request.body);
        const transaction = await txService.createTransaction(request.params.sessionId, input);

        await auditService.log({
          userId: caller.userId,
          action: 'TRANSACTION_CREATED',
          details: { sessionId: request.params.sessionId, type: input.type, amount: input.amount, playerId: input.playerId },
        });

        return reply.status(201).send(transaction);
      } catch (err: any) {
        if (err.message === 'Session is closed, cannot add transactions') {
          return reply.status(409).send({ error: 'Conflict', message: err.message });
        }
        if (err.message.includes('Idempotency')) {
          return reply.status(200).send(err.existingRecord);
        }
        return reply.status(400).send({ error: 'BadRequest', message: err.message });
      }
    },
  );

  // GET /sessions/:sessionId/transactions
  server.get<{ Params: { sessionId: string } }>(
    '/:sessionId/transactions',
    { preHandler: [server.authenticate] },
    async (request, reply) => {
      const transactions = await txService.getSessionTransactions(request.params.sessionId);
      return reply.send(transactions);
    },
  );

  // GET /sessions/:sessionId/summary
  server.get<{ Params: { sessionId: string } }>(
    '/:sessionId/summary',
    { preHandler: [server.authenticate] },
    async (request, reply) => {
      const summary = await txService.getSessionSummary(request.params.sessionId);
      return reply.send(summary);
    },
  );
};
