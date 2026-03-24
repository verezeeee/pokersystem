import { FastifyPluginAsync } from 'fastify';
import { PaymentsService, createPaymentSchema } from './payments.service';
import { AuditService } from '../audit/audit.service';

export const paymentsRoutes: FastifyPluginAsync = async (server) => {
  const paymentsService = new PaymentsService(server.prisma);
  const auditService = new AuditService(server.prisma);

  // POST /payments/create — create AbacatePay billing
  server.post(
    '/create',
    { preHandler: [server.authenticate] },
    async (request, reply) => {
      try {
        const input = createPaymentSchema.parse(request.body);
        const result = await paymentsService.createPayment(request.user.clubId, input);

        await auditService.log({
          userId: request.user.userId,
          action: 'PAYMENT_CREATED',
          details: { amount: input.amount, method: input.method, paymentId: result.paymentId },
        });

        return reply.send(result);
      } catch (err: any) {
        return reply.status(400).send({ error: 'BadRequest', message: err.message });
      }
    },
  );

  // GET /payments — list payments for the club
  server.get(
    '/',
    { preHandler: [server.authenticate] },
    async (request, reply) => {
      const payments = await paymentsService.getPaymentsByClub(request.user.clubId);
      return reply.send(payments);
    },
  );

  // POST /payments/webhooks/abacatepay — receive AbacatePay webhook
  server.post('/webhooks/abacatepay', async (request, reply) => {
    try {
      // Extract secret from headers (x-webhook-secret) or query params
      const secret =
        (request.headers['x-webhook-secret'] as string) ||
        (request.query as any)?.secret;

      const result = await paymentsService.processWebhook(request.body, secret);

      await auditService.log({
        action: 'WEBHOOK_RECEIVED',
        details: { result, payload: request.body },
      });

      // Always respond 200 quickly to prevent retries
      return reply.send({ ok: true, ...result });
    } catch (err: any) {
      if (err.message === 'Invalid webhook secret') {
        return reply.status(401).send({ error: 'Unauthorized', message: 'Invalid webhook secret' });
      }
      // Log error but respond 200 to avoid endless retries
      console.error('Webhook processing error:', err);
      return reply.send({ ok: false, error: err.message });
    }
  });

  // POST /payments/simulate/:externalId — DEV ONLY: simulate billing.paid webhook
  server.post<{ Params: { externalId: string } }>(
    '/simulate/:externalId',
    async (request, reply) => {
      if (process.env.NODE_ENV === 'production') {
        return reply.status(404).send({ error: 'Not found' });
      }
      const result = await paymentsService.simulateWebhook(request.params.externalId);
      return reply.send(result);
    },
  );
};
