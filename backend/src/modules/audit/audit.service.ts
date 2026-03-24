import { PrismaClient } from '@prisma/client';

interface LogInput {
  userId?: string;
  action: string;
  details?: Record<string, any>;
  ipAddress?: string;
}

export class AuditService {
  constructor(private prisma: PrismaClient) {}

  async log(input: LogInput) {
    try {
      await this.prisma.auditLog.create({
        data: {
          userId: input.userId,
          action: input.action,
          details: input.details,
          ipAddress: input.ipAddress,
        },
      });
    } catch (err) {
      // Non-blocking: audit failures should not break business logic
      console.error('Audit log failed:', err);
    }
  }

  async findByClub(clubId: string, limit = 100) {
    return this.prisma.auditLog.findMany({
      where: { user: { clubId } },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: { user: { select: { name: true, email: true, role: true } } },
    });
  }
}
