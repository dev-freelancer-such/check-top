import { PrismaD1 } from '@prisma/adapter-d1'

import { env } from '../config/env.ts'
import { PrismaClient } from '../generated/prisma/client.ts'

export const prisma = new PrismaClient({ adapter: new PrismaD1(env.DB) })
