import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create a default club
  const club = await prisma.club.upsert({
    where: { id: '00000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000001',
      name: 'Clube Demo',
      address: { city: 'São Paulo', state: 'SP' },
      config: { timezone: 'America/Sao_Paulo', defaultRakePercent: 5 },
    },
  });

  console.log(`✅ Club created: ${club.name}`);

  // Create owner user
  const ownerEmail = process.env.SEED_OWNER_EMAIL || 'owner@pokerclub.com';
  const ownerPassword = process.env.SEED_OWNER_PASSWORD || 'changeme123';
  const passwordHash = await bcrypt.hash(ownerPassword, 10);

  const owner = await prisma.user.upsert({
    where: { email: ownerEmail },
    update: {},
    create: {
      clubId: club.id,
      name: 'Club Owner',
      email: ownerEmail,
      passwordHash,
      role: 'OWNER',
    },
  });

  console.log(`✅ Owner user created: ${owner.email}`);

  // Create sample dealer
  const dealer = await prisma.user.upsert({
    where: { email: 'dealer@pokerclub.com' },
    update: {},
    create: {
      clubId: club.id,
      name: 'João Dealer',
      email: 'dealer@pokerclub.com',
      passwordHash: await bcrypt.hash('dealer123', 10),
      role: 'DEALER',
    },
  });

  console.log(`✅ Dealer user created: ${dealer.email}`);

  // Create sample table
  const table = await prisma.table.upsert({
    where: { id: '00000000-0000-0000-0000-000000000010' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000010',
      clubId: club.id,
      name: 'Mesa 1 - SALA VIP',
      smallBlind: 10,
      bigBlind: 20,
      rakePercent: 5.0,
      maxPlayers: 9,
    },
  });

  console.log(`✅ Table created: ${table.name}`);

  // Create sample players
  const player1 = await prisma.player.upsert({
    where: { id: '00000000-0000-0000-0000-000000000020' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000020',
      clubId: club.id,
      name: 'José Silva',
      email: 'jose.silva@example.com',
      phone: '(11) 91234-5678',
    },
  });

  const player2 = await prisma.player.upsert({
    where: { id: '00000000-0000-0000-0000-000000000021' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000021',
      clubId: club.id,
      name: 'Maria Santos',
      email: 'maria.santos@example.com',
      phone: '(11) 98765-4321',
    },
  });

  console.log(`✅ Players created: ${player1.name}, ${player2.name}`);

  console.log('\n🎉 Seed completed!');
  console.log(`\nLogin with: ${ownerEmail} / ${ownerPassword}`);
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
