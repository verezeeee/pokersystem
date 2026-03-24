import { FastifyPluginAsync } from 'fastify';
import { AuthService } from './auth.service';
import { loginSchema, registerSchema } from './auth.schema';
import { AuditService } from '../audit/audit.service';

export const authRoutes: FastifyPluginAsync = async (server) => {
  const authService = new AuthService(server.prisma);
  const auditService = new AuditService(server.prisma);

  // POST /auth/login
  server.post('/login', async (request, reply) => {
    try {
      const input = loginSchema.parse(request.body);
      const user = await authService.login(input);

      const token = server.jwt.sign({
        userId: user.userId,
        clubId: user.clubId,
        email: user.email,
        role: user.role,
      });

      await auditService.log({ action: 'USER_LOGIN', details: { email: user.email } });

      return reply.send({
        accessToken: token,
        expiresIn: process.env.JWT_EXPIRES_IN || '7d',
        user: {
          id: user.userId,
          name: user.name,
          email: user.email,
          role: user.role,
          club: user.club,
        },
      });
    } catch (err: any) {
      if (err.message === 'Invalid credentials') {
        return reply.status(401).send({ error: 'Unauthorized', message: 'Invalid credentials' });
      }
      return reply.status(400).send({ error: 'BadRequest', message: err.message });
    }
  });

  // POST /auth/register
  server.post(
    '/register',
    { preHandler: [server.authenticate] },
    async (request, reply) => {
      try {
        // Only OWNER or MANAGER can register new users
        const caller = request.user;
        if (!['OWNER', 'MANAGER'].includes(caller.role)) {
          return reply.status(403).send({ error: 'Forbidden', message: 'Insufficient permissions' });
        }

        const input = registerSchema.parse(request.body);
        // Force club to caller's club (prevents cross-tenant registration)
        input.clubId = caller.clubId;

        const user = await authService.register(input);

        await auditService.log({
          userId: caller.userId,
          action: 'USER_REGISTERED',
          details: { email: user.email, role: user.role },
        });

        return reply.status(201).send(user);
      } catch (err: any) {
        if (err.message === 'Email already in use') {
          return reply.status(409).send({ error: 'Conflict', message: err.message });
        }
        return reply.status(400).send({ error: 'BadRequest', message: err.message });
      }
    },
  );

  // GET /auth/me
  server.get('/me', { preHandler: [server.authenticate] }, async (request, reply) => {
    const user = await authService.getUserById(request.user.userId);
    if (!user) return reply.status(404).send({ error: 'Not found' });
    return reply.send(user);
  });
};
