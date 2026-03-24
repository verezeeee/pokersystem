import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { LoginInput, RegisterInput } from './auth.schema';

export class AuthService {
  constructor(private prisma: PrismaClient) {}

  async login(input: LoginInput) {
    const user = await this.prisma.user.findUnique({
      where: { email: input.email },
      include: { club: { select: { id: true, name: true } } },
    });

    if (!user || !user.isActive) {
      throw new Error('Invalid credentials');
    }

    const passwordMatch = await bcrypt.compare(input.password, user.passwordHash);
    if (!passwordMatch) {
      throw new Error('Invalid credentials');
    }

    return {
      userId: user.id,
      clubId: user.clubId,
      email: user.email,
      name: user.name,
      role: user.role,
      club: user.club,
    };
  }

  async register(input: RegisterInput) {
    // Check if club exists
    const club = await this.prisma.club.findUnique({ where: { id: input.clubId } });
    if (!club) {
      throw new Error('Club not found');
    }

    // Check email uniqueness across all clubs
    const existing = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (existing) {
      throw new Error('Email already in use');
    }

    const passwordHash = await bcrypt.hash(input.password, 10);

    const user = await this.prisma.user.create({
      data: {
        clubId: input.clubId,
        name: input.name,
        email: input.email,
        phone: input.phone,
        passwordHash,
        role: input.role,
      },
      select: {
        id: true,
        clubId: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });

    return user;
  }

  async getUserById(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        clubId: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });
  }
}
