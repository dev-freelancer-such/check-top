import type { RequestHandler } from 'express'

import { prisma } from '../../lib/prisma.ts'

export const healthController = {
  /** API sống + kết nối được DB. */
  check: async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`
    res.json({ status: 'ok' })
  },
} satisfies Record<string, RequestHandler>
