import { PrismaClient } from '@prisma/client';
import { AbacatePayClient } from './abacatepay.client';
import { z } from 'zod';

export const createPaymentSchema = z.object({
  amount: z.number().positive(), // in BRL (we convert to cents for AbacatePay)
  method: z.enum(['PIX', 'CARD']).default('PIX'),
  description: z.string().default('Compra de fichas'),
  ourReference: z.string().optional(), // sessionId or playerId etc
  playerId: z.string().uuid().optional(),
});

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;

export class PaymentsService {
  private abacatePay: AbacatePayClient;

  constructor(private prisma: PrismaClient) {
    this.abacatePay = new AbacatePayClient(
      process.env.ABACATEPAY_API_KEY || 'test-key',
      process.env.ABACATEPAY_BASE_URL,
    );
  }

  async createPayment(clubId: string, input: CreatePaymentInput) {
    // Convert BRL to cents for AbacatePay
    const amountInCents = Math.round(input.amount * 100);

    // Generate a unique external ID for AbacatePay
    const { v4: uuidv4 } = await import('uuid');
    const externalRef = `payment_${uuidv4()}`;

    let paymentUrl = '';
    let abacateId = externalRef;

    try {
      const billing = await this.abacatePay.createBilling({
        amount: amountInCents,
        methods: [input.method],
        description: input.description,
        externalId: externalRef,
      });
      paymentUrl = billing.url;
      abacateId = billing.id || externalRef;
    } catch (err: any) {
      // In dev/test mode, simulate a payment URL
      if (process.env.NODE_ENV !== 'production') {
        paymentUrl = `http://localhost:3000/payments/simulate/${externalRef}`;
      } else {
        throw new Error(`Payment gateway error: ${err.message}`);
      }
    }

    const payment = await this.prisma.payment.create({
      data: {
        clubId,
        playerId: input.playerId,
        externalId: abacateId,
        ourReference: input.ourReference,
        amount: input.amount,
        method: input.method,
        status: 'PENDING',
        paymentUrl,
      },
    });

    return { paymentUrl: payment.paymentUrl, paymentId: payment.id, externalId: payment.externalId };
  }

  async processWebhook(payload: any, secret?: string) {
    // Validate webhook secret
    const expectedSecret = process.env.ABACATEPAY_WEBHOOK_SECRET;
    if (expectedSecret && secret !== expectedSecret) {
      throw new Error('Invalid webhook secret');
    }

    const { event, data } = payload;

    if (event !== 'billing.paid' && event !== 'billing.failed') {
      return { ignored: true, reason: 'Unhandled event type' };
    }

    // Idempotency: check if already processed
    const payment = await this.prisma.payment.findFirst({
      where: {
        OR: [{ externalId: data.id }, { externalId: data.externalId }],
      },
    });

    if (!payment) {
      return { ignored: true, reason: 'Payment not found for this billing ID' };
    }

    if (payment.webhookProcessed) {
      return { ignored: true, reason: 'Already processed (idempotent)' };
    }

    // Update payment status
    const newStatus = event === 'billing.paid' ? 'PAID' : 'FAILED';
    await this.prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: newStatus,
        webhookProcessed: true,
        metadata: data,
      },
    });

    return { processed: true, paymentId: payment.id, status: newStatus };
  }

  async getPaymentsByClub(clubId: string) {
    return this.prisma.payment.findMany({
      where: { clubId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { player: { select: { id: true, name: true } } },
    });
  }

  // Simulate payment confirmation (dev/test only)
  async simulateWebhook(externalId: string) {
    return this.processWebhook(
      {
        event: 'billing.paid',
        data: {
          id: externalId,
          externalId,
          amount: 0,
          status: 'PAID',
          paidAmount: 0,
        },
      },
      process.env.ABACATEPAY_WEBHOOK_SECRET,
    );
  }
}
