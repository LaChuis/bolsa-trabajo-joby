import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }

// Si el cliente en memoria no tiene los modelos nuevos (tras prisma generate), recrearlo automáticamente
if (globalForPrisma.prisma && !(globalForPrisma.prisma as any).catalogoFrasesTestimonio) {
  globalForPrisma.prisma = new PrismaClient()
}

export const prisma = globalForPrisma.prisma || new PrismaClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma