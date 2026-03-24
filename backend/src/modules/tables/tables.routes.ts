import { FastifyPluginAsync } from 'fastify';
import { TablesService } from './tables.service';
import { AuditService } from '../audit/audit.service';

export const tablesRoutes: FastifyPluginAsync = async (server) => {
  const tablesService = new TablesService(server.prisma);
  const auditService = new AuditService(server.prisma);

  // GET /tables/:tableId
  server.get<{ Params: { tableId: string } }>(
    '/:tableId',
    { preHandler: [server.authenticate] },
    async (request, reply) => {
      const table = await tablesService.findById(request.params.tableId);
      if (!table) return reply.status(404).send({ error: 'Table not found' });
      // Enforce tenant isolation
      if (table.clubId !== request.user.clubId) {
        return reply.status(403).send({ error: 'Forbidden' });
      }
      return reply.send(table);
    },
  );

  // PUT /tables/:tableId/start — start a session
  server.put<{ Params: { tableId: string } }>(
    '/:tableId/start',
    { preHandler: [server.authenticate] },
    async (request, reply) => {
      const caller = request.user;
      if (!['OWNER', 'MANAGER', 'DEALER'].includes(caller.role)) {
        return reply.status(403).send({ error: 'Forbidden' });
      }

      try {
        // Verify table belongs to caller's club
        const table = await server.prisma.table.findUnique({ where: { id: request.params.tableId } });
        if (!table || table.clubId !== caller.clubId) {
          return reply.status(404).send({ error: 'Table not found' });
        }

        const session = await tablesService.startSession(request.params.tableId);
        await auditService.log({
          userId: caller.userId,
          action: 'SESSION_STARTED',
          details: { tableId: request.params.tableId, sessionId: session.id },
        });

        return reply.send({ sessionId: session.id, status: session.status, startTime: session.startTime });
      } catch (err: any) {
        return reply.status(400).send({ error: 'BadRequest', message: err.message });
      }
    },
  );

  // PUT /tables/:tableId/stop — close a session
  server.put<{ Params: { tableId: string } }>(
    '/:tableId/stop',
    { preHandler: [server.authenticate] },
    async (request, reply) => {
      const caller = request.user;
      if (!['OWNER', 'MANAGER', 'DEALER'].includes(caller.role)) {
        return reply.status(403).send({ error: 'Forbidden' });
      }

      try {
        const table = await server.prisma.table.findUnique({ where: { id: request.params.tableId } });
        if (!table || table.clubId !== caller.clubId) {
          return reply.status(404).send({ error: 'Table not found' });
        }

        const result = await tablesService.stopSession(request.params.tableId);
        await auditService.log({
          userId: caller.userId,
          action: 'SESSION_STOPPED',
          details: { tableId: request.params.tableId, sessionId: result.session.id, summary: result.summary },
        });

        return reply.send(result);
      } catch (err: any) {
        return reply.status(400).send({ error: 'BadRequest', message: err.message });
      }
    },
  );

  // PATCH /tables/:tableId — update table settings
  server.patch<{ Params: { tableId: string } }>(
    '/:tableId',
    { preHandler: [server.authenticate] },
    async (request, reply) => {
      const caller = request.user;
      if (!['OWNER', 'MANAGER'].includes(caller.role)) {
        return reply.status(403).send({ error: 'Forbidden' });
      }

      const table = await server.prisma.table.findUnique({ where: { id: request.params.tableId } });
      if (!table || table.clubId !== caller.clubId) {
        return reply.status(404).send({ error: 'Table not found' });
      }

      const updated = await server.prisma.table.update({
        where: { id: request.params.tableId },
        data: request.body as any,
      });

      return reply.send(updated);
    },
  );
};
