import { defineConfig } from 'prisma/config'

/**
 * Runtime dùng D1 binding (xem src/lib/prisma.ts) — `datasource` ở đây chỉ để
 * `scripts/new-migration.mjs` diff schema với 1 file SQLite tạm dựng từ `migrations/`.
 */
export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    url: process.env.PRISMA_DIFF_DATABASE_URL ?? 'file:./.wrangler/prisma-diff.db',
  },
})
