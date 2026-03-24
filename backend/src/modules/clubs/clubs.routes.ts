import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { ClubsService, createClubSchema, updateClubSchema } from './clubs.service';
import { AuditService } from '../audit/audit.service';

const tableCreateSchema = z.object({
  name: z.string().min(2),
  smallBlind: z.number().int().positive(),
  bigBlind: z.number().int().positive(),
  rakePercent: z.number().min(0).max(100),
  maxPlayers: z.number().int().min(2).max(10).default(9),
});

export const clubsRoutes: FastifyPluginAsync = async (server) => {
  const clubsService = new ClubsService(server.prisma);
  const auditService = new AuditService(server.prisma);

  // GET /clubs — list all clubs (OWNER only for super admin; others see their own)
  server.get('/', { preHandler: [server.authenticate] }, async (request, reply) => {
    const caller = request.user;
    // For now, return just the caller's club unless we later add a super-admin role
    const club = await clubsService.findById(caller.clubId);
    return reply.send(club ? [club] : []);
  });

  // GET /clubs/:clubId
  server.get<{ Params: { clubId: string } }>(
    '/:clubId',
    { preHandler: [server.authenticate] },
    async (request, reply) => {
      const { clubId } = request.params;
      // Enforce tenant isolation
      if (request.user.clubId !== clubId && request.user.role !== 'OWNER') {
        return reply.status(403).send({ error: 'Forbidden' });
      }
      const club = await clubsService.findById(clubId);
      if (!club) return reply.status(404).send({ error: 'Club not found' });
      return reply.send(club);
    },
  );

  // POST /clubs — create new club (public for initial registration)
  server.post('/', async (request, reply) => {
    try {
      const input = createClubSchema.parse(request.body);
      const club = await clubsService.create(input);
      await auditService.log({ action: 'CLUB_CREATED', details: { clubId: club.id, name: club.name } });
      return reply.status(201).send(club);
    } catch (err: any) {
      return reply.status(400).send({ error: 'BadRequest', message: err.message });
    }
  });

  // PATCH /clubs/:clubId
  server.patch<{ Params: { clubId: string } }>(
    '/:clubId',
    { preHandler: [server.authenticate] },
    async (request, reply) => {
      const { clubId } = request.params;
      const caller = request.user;
      if (caller.clubId !== clubId || !['OWNER', 'MANAGER'].includes(caller.role)) {
        return reply.status(403).send({ error: 'Forbidden' });
      }

      try {
        const input = updateClubSchema.parse(request.body);
        const club = await clubsService.update(clubId, input);
        await auditService.log({ userId: caller.userId, action: 'CLUB_UPDATED', details: { clubId } });
        return reply.send(club);
      } catch (err: any) {
        return reply.status(400).send({ error: 'BadRequest', message: err.message });
      }
    },
  );

  // GET /clubs/:clubId/tables — list tables for a club
  server.get<{ Params: { clubId: string } }>(
    '/:clubId/tables',
    { preHandler: [server.authenticate] },
    async (request, reply) => {
      const { clubId } = request.params;
      if (request.user.clubId !== clubId) {
        return reply.status(403).send({ error: 'Forbidden' });
      }
      const tables = await server.prisma.table.findMany({
        where: { clubId },
        include: { sessions: { where: { status: 'OPEN' }, take: 1 } },
        orderBy: { createdAt: 'asc' },
      });
      return reply.send(tables);
    },
  );

  // POST /clubs/:clubId/tables — create table
  server.post<{ Params: { clubId: string } }>(
    '/:clubId/tables',
    { preHandler: [server.authenticate] },
    async (request, reply) => {
      const { clubId } = request.params;
      const caller = request.user;
      if (caller.clubId !== clubId || !['OWNER', 'MANAGER'].includes(caller.role)) {
        return reply.status(403).send({ error: 'Forbidden' });
      }

      try {
        const input = tableCreateSchema.parse(request.body);
        const table = await server.prisma.table.create({ data: { clubId, ...input } });
        await auditService.log({ userId: caller.userId, action: 'TABLE_CREATED', details: { tableId: table.id, name: table.name } });
        return reply.status(201).send(table);
      } catch (err: any) {
        return reply.status(400).send({ error: 'BadRequest', message: err.message });
      }
    },
  );

  // GET /clubs/:clubId/players
  server.get<{ Params: { clubId: string } }>(
    '/:clubId/players',
    { preHandler: [server.authenticate] },
    async (request, reply) => {
      const { clubId } = request.params;
      if (request.user.clubId !== clubId) {
        return reply.status(403).send({ error: 'Forbidden' });
      }
      const players = await server.prisma.player.findMany({
        where: { clubId, isActive: true },
        orderBy: { name: 'asc' },
      });
      return reply.send(players);
    },
  );
};
