import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { AuditService } from '../audit/audit.service';

const createPlayerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  taxId: z.string().optional(),
});

export const playersRoutes: FastifyPluginAsync = async (server) => {
  const auditService = new AuditService(server.prisma);

  // POST /players — create player (within caller's club)
  server.post(
    '/',
    { preHandler: [server.authenticate] },
    async (request, reply) => {
      const caller = request.user;
      if (!['OWNER', 'MANAGER', 'DEALER'].includes(caller.role)) {
        return reply.status(403).send({ error: 'Forbidden' });
      }

      try {
        const input = createPlayerSchema.parse(request.body);
        const player = await server.prisma.player.create({
          data: { ...input, clubId: caller.clubId },
        });

        await auditService.log({ userId: caller.userId, action: 'PLAYER_CREATED', details: { playerId: player.id, name: player.name } });
        return reply.status(201).send(player);
      } catch (err: any) {
        return reply.status(400).send({ error: 'BadRequest', message: err.message });
      }
    },
  );

  // GET /players/:playerId
  server.get<{ Params: { playerId: string } }>(
    '/:playerId',
    { preHandler: [server.authenticate] },
    async (request, reply) => {
      const player = await server.prisma.player.findUnique({
        where: { id: request.params.playerId },
        include: {
          kycInfo: true,
          transactions: {
            orderBy: { createdAt: 'desc' },
            take: 20,
          },
        },
      });

      if (!player || player.clubId !== request.user.clubId) {
        return reply.status(404).send({ error: 'Player not found' });
      }

      return reply.send(player);
    },
  );

  // PATCH /players/:playerId
  server.patch<{ Params: { playerId: string } }>(
    '/:playerId',
    { preHandler: [server.authenticate] },
    async (request, reply) => {
      const caller = request.user;
      const player = await server.prisma.player.findUnique({ where: { id: request.params.playerId } });
      if (!player || player.clubId !== caller.clubId) {
        return reply.status(404).send({ error: 'Player not found' });
      }

      const input = createPlayerSchema.partial().parse(request.body);
      const updated = await server.prisma.player.update({
        where: { id: request.params.playerId },
        data: input,
      });

      return reply.send(updated);
    },
  );

  // DELETE /players/:playerId (soft delete)
  server.delete<{ Params: { playerId: string } }>(
    '/:playerId',
    { preHandler: [server.authenticate] },
    async (request, reply) => {
      const caller = request.user;
      if (!['OWNER', 'MANAGER'].includes(caller.role)) {
        return reply.status(403).send({ error: 'Forbidden' });
      }

      const player = await server.prisma.player.findUnique({ where: { id: request.params.playerId } });
      if (!player || player.clubId !== caller.clubId) {
        return reply.status(404).send({ error: 'Player not found' });
      }

      await server.prisma.player.update({
        where: { id: request.params.playerId },
        data: { isActive: false },
      });

      await auditService.log({ userId: caller.userId, action: 'PLAYER_DEACTIVATED', details: { playerId: player.id } });
      return reply.status(204).send();
    },
  );
};
