import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';

// keep the client on global so hot reloads don't open a new db connection each time
const globalForPrisma = global as unknown as { prisma: PrismaClient };

let prisma: PrismaClient;

// reuse existing client
if (globalForPrisma.prisma) {
  prisma = globalForPrisma.prisma;
} else {
  // otherwise create one on top of a pg pool
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const adapter = new PrismaPg(pool);

  prisma = new PrismaClient({ adapter });
}

// only cache it in dev
if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export default prisma;