import { PaymentsService } from '../payments.service';
import { Decimal } from '@prisma/client/runtime/library';

const mockPrisma = {
  payment: {
    create: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
    findMany: jest.fn(),
  },
} as any;

describe('PaymentsService', () => {
  let paymentsService: PaymentsService;

  beforeEach(() => {
    paymentsService = new PaymentsService(mockPrisma);
    jest.clearAllMocks();
    // Ensure dev mode for simulated payment URL
    process.env.NODE_ENV = 'test';
  });

  describe('processWebhook', () => {
    it('should mark payment as PAID on billing.paid event', async () => {
      const payment = {
        id: 'payment-1',
        externalId: 'bill_abc',
        webhookProcessed: false,
      };
      mockPrisma.payment.findFirst.mockResolvedValue(payment);
      mockPrisma.payment.update.mockResolvedValue({ ...payment, status: 'PAID', webhookProcessed: true });

      const result = await paymentsService.processWebhook({
        event: 'billing.paid',
        data: {
          id: 'bill_abc',
          externalId: 'our-ref-123',
          amount: 10000,
          status: 'PAID',
          paidAmount: 10000,
        },
      });

      expect(result.processed).toBe(true);
      expect(result.status).toBe('PAID');
      expect(mockPrisma.payment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'payment-1' },
          data: expect.objectContaining({ status: 'PAID', webhookProcessed: true }),
        }),
      );
    });

    it('should be idempotent for already-processed webhooks', async () => {
      mockPrisma.payment.findFirst.mockResolvedValue({
        id: 'payment-1',
        externalId: 'bill_abc',
        webhookProcessed: true, // Already processed
      });

      const result = await paymentsService.processWebhook({
        event: 'billing.paid',
        data: { id: 'bill_abc', externalId: 'ref', amount: 10000, status: 'PAID', paidAmount: 10000 },
      });

      expect(result.ignored).toBe(true);
      expect(result.reason).toBe('Already processed (idempotent)');
      expect(mockPrisma.payment.update).not.toHaveBeenCalled();
    });

    it('should ignore unknown event types', async () => {
      const result = await paymentsService.processWebhook({
        event: 'billing.created',
        data: {},
      });

      expect(result.ignored).toBe(true);
      expect(result.reason).toBe('Unhandled event type');
    });

    it('should reject invalid webhook secret', async () => {
      process.env.ABACATEPAY_WEBHOOK_SECRET = 'correct-secret';

      await expect(
        paymentsService.processWebhook({ event: 'billing.paid', data: {} }, 'wrong-secret'),
      ).rejects.toThrow('Invalid webhook secret');

      delete process.env.ABACATEPAY_WEBHOOK_SECRET;
    });

    it('should mark payment as FAILED on billing.failed event', async () => {
      mockPrisma.payment.findFirst.mockResolvedValue({
        id: 'payment-2',
        externalId: 'bill_fail',
        webhookProcessed: false,
      });
      mockPrisma.payment.update.mockResolvedValue({ id: 'payment-2', status: 'FAILED' });

      const result = await paymentsService.processWebhook({
        event: 'billing.failed',
        data: { id: 'bill_fail', externalId: 'ref', amount: 5000 },
      });

      expect(result.status).toBe('FAILED');
    });

    it('should ignore webhook for unknown payment reference', async () => {
      mockPrisma.payment.findFirst.mockResolvedValue(null);

      const result = await paymentsService.processWebhook({
        event: 'billing.paid',
        data: { id: 'unknown_bill', externalId: 'unknown' },
      });

      expect(result.ignored).toBe(true);
      expect(result.reason).toBe('Payment not found for this billing ID');
    });
  });
});
