import { TransactionsService } from '../transactions.service';

// Helper to create a Decimal-like object (matches how Prisma serializes values in tests)
const dec = (n: number) => ({ toNumber: () => n, toString: () => String(n), valueOf: () => n } as any);

const makePlayer = (overrides = {}) => ({
  id: 'player-1',
  clubId: 'club-1',
  name: 'José Silva',
  email: null,
  phone: null,
  taxId: null,
  deposit: dec(0),
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

const makeSession = (overrides: any = {}) => ({
  id: 'session-1',
  tableId: 'table-1',
  status: 'OPEN',
  startTime: new Date(),
  endTime: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  table: { id: 'table-1', clubId: 'club-1', rakePercent: dec(5) },
  ...overrides,
});

const mockPrisma = {
  session: { findUnique: jest.fn() },
  transaction: { findUnique: jest.fn(), create: jest.fn(), findMany: jest.fn() },
  player: { findUnique: jest.fn(), update: jest.fn() },
  rakePot: { findUnique: jest.fn(), update: jest.fn() },
  $transaction: jest.fn(),
} as any;

describe('TransactionsService', () => {
  let txService: TransactionsService;

  beforeEach(() => {
    txService = new TransactionsService(mockPrisma);
    jest.clearAllMocks();
  });

  describe('createTransaction', () => {
    it('should throw if session is closed', async () => {
      mockPrisma.session.findUnique.mockResolvedValue(makeSession({ status: 'CLOSED' }));

      await expect(
        txService.createTransaction('session-1', {
          playerId: 'player-1',
          type: 'BUYIN',
          amount: 100,
        }),
      ).rejects.toThrow('Session is closed');
    });

    it('should throw if session not found', async () => {
      mockPrisma.session.findUnique.mockResolvedValue(null);

      await expect(
        txService.createTransaction('session-x', { playerId: 'p1', type: 'BUYIN', amount: 50 }),
      ).rejects.toThrow('Session not found');
    });

    it('should return existing transaction for duplicate idempotency key', async () => {
      mockPrisma.session.findUnique.mockResolvedValue(makeSession());
      const existingTx = { id: 'tx-existing', idempotencyKey: 'key-1', amount: dec(100) };
      mockPrisma.transaction.findUnique.mockResolvedValue(existingTx);

      const result = await txService.createTransaction('session-1', {
        playerId: 'player-1',
        type: 'BUYIN',
        amount: 100,
        idempotencyKey: 'key-1',
      });

      expect(result.id).toBe('tx-existing');
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('should throw if player belongs to different club', async () => {
      mockPrisma.session.findUnique.mockResolvedValue(makeSession({ table: { clubId: 'club-1' } }));
      mockPrisma.transaction.findUnique.mockResolvedValue(null);
      mockPrisma.player.findUnique.mockResolvedValue(makePlayer({ clubId: 'club-2' }));

      await expect(
        txService.createTransaction('session-1', { playerId: 'player-1', type: 'BUYIN', amount: 100 }),
      ).rejects.toThrow('Player not found or does not belong to this club');
    });
  });

  describe('getSessionSummary', () => {
    it('should correctly calculate totals', async () => {
      mockPrisma.transaction.findMany.mockResolvedValue([
        { type: 'BUYIN', amount: 200 },
        { type: 'ADDON', amount: 100 },
        { type: 'CASHOUT', amount: 150 },
        { type: 'RAKE', amount: 50 },
      ]);
      mockPrisma.rakePot.findUnique.mockResolvedValue({ totalRake: 50 });

      const summary = await txService.getSessionSummary('session-1');

      expect(summary.totalBuyins).toBe(200);
      expect(summary.totalAddons).toBe(100);
      expect(summary.totalCashouts).toBe(150);
      expect(summary.totalRake).toBe(50);
      expect(summary.totalIn).toBe(300);
      expect(summary.rakePotTotal).toBe(50);
    });

    it('should return zeros for empty session', async () => {
      mockPrisma.transaction.findMany.mockResolvedValue([]);
      mockPrisma.rakePot.findUnique.mockResolvedValue(null);

      const summary = await txService.getSessionSummary('session-1');

      expect(summary.totalBuyins).toBe(0);
      expect(summary.totalCashouts).toBe(0);
      expect(summary.totalRake).toBe(0);
      expect(summary.rakePotTotal).toBe(0);
    });
  });
});
