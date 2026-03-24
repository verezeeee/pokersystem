import { PrismaClient } from '@prisma/client';
import { z } from 'zod';

export const createClubSchema = z.object({
  name: z.string().min(2),
  address: z.record(z.any()).optional(),
  config: z.record(z.any()).optional(),
});

export const updateClubSchema = createClubSchema.partial();

export class ClubsService {
  constructor(private prisma: PrismaClient) {}

  async findAll() {
    return this.prisma.club.findMany({
      select: {
        id: true,
        name: true,
        address: true,
        config: true,
        createdAt: true,
        _count: { select: { tables: true, players: true, users: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: string) {
    return this.prisma.club.findUnique({
      where: { id },
      include: {
        _count: { select: { tables: true, players: true, users: true } },
      },
    });
  }

  async create(input: z.infer<typeof createClubSchema>) {
    return this.prisma.club.create({
      data: input,
    });
  }

  async update(id: string, input: z.infer<typeof updateClubSchema>) {
    return this.prisma.club.update({
      where: { id },
      data: input,
    });
  }
}
