import { AuthService } from '../auth.service';
import bcrypt from 'bcryptjs';

// Mock Prisma client
const mockPrisma = {
  user: {
    findUnique: jest.fn(),
    create: jest.fn(),
  },
  club: {
    findUnique: jest.fn(),
  },
} as any;

describe('AuthService', () => {
  let authService: AuthService;

  beforeEach(() => {
    authService = new AuthService(mockPrisma);
    jest.clearAllMocks();
  });

  describe('login', () => {
    it('should return user data on valid credentials', async () => {
      const passwordHash = await bcrypt.hash('correctpassword', 10);
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-123',
        clubId: 'club-123',
        email: 'test@test.com',
        name: 'Test User',
        role: 'OWNER',
        passwordHash,
        isActive: true,
        club: { id: 'club-123', name: 'Test Club' },
      });

      const result = await authService.login({ email: 'test@test.com', password: 'correctpassword' });

      expect(result.userId).toBe('user-123');
      expect(result.role).toBe('OWNER');
      expect(result.email).toBe('test@test.com');
    });

    it('should throw on wrong password', async () => {
      const passwordHash = await bcrypt.hash('correctpassword', 10);
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-123',
        clubId: 'club-123',
        email: 'test@test.com',
        passwordHash,
        isActive: true,
      });

      await expect(
        authService.login({ email: 'test@test.com', password: 'wrongpassword' }),
      ).rejects.toThrow('Invalid credentials');
    });

    it('should throw when user does not exist', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(
        authService.login({ email: 'noone@test.com', password: 'any' }),
      ).rejects.toThrow('Invalid credentials');
    });

    it('should throw when user is inactive', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-123',
        isActive: false,
        passwordHash: await bcrypt.hash('pass', 10),
      });

      await expect(
        authService.login({ email: 'test@test.com', password: 'pass' }),
      ).rejects.toThrow('Invalid credentials');
    });
  });

  describe('register', () => {
    it('should create and return a new user', async () => {
      mockPrisma.club.findUnique.mockResolvedValue({ id: 'club-123', name: 'Test Club' });
      mockPrisma.user.findUnique.mockResolvedValue(null); // email not taken
      mockPrisma.user.create.mockResolvedValue({
        id: 'user-new',
        clubId: 'club-123',
        name: 'New User',
        email: 'newuser@test.com',
        role: 'DEALER',
        createdAt: new Date(),
      });

      const result = await authService.register({
        clubId: 'club-123',
        name: 'New User',
        email: 'newuser@test.com',
        password: 'password123',
        role: 'DEALER',
      });

      expect(result.email).toBe('newuser@test.com');
      expect(result.role).toBe('DEALER');
    });

    it('should throw if club not found', async () => {
      mockPrisma.club.findUnique.mockResolvedValue(null);

      await expect(
        authService.register({
          clubId: 'nonexistent',
          name: 'User',
          email: 'a@b.com',
          password: 'pass',
          role: 'DEALER',
        }),
      ).rejects.toThrow('Club not found');
    });

    it('should throw if email already in use', async () => {
      mockPrisma.club.findUnique.mockResolvedValue({ id: 'club-123' });
      mockPrisma.user.findUnique.mockResolvedValue({ id: 'existing', email: 'taken@test.com' });

      await expect(
        authService.register({
          clubId: 'club-123',
          name: 'User',
          email: 'taken@test.com',
          password: 'pass',
          role: 'DEALER',
        }),
      ).rejects.toThrow('Email already in use');
    });
  });
});
