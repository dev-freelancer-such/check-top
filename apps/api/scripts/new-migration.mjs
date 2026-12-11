#!/usr/bin/env node
// Tạo file migration D1 mới từ thay đổi trong prisma/schema.prisma.
//   yarn db:migration:new add_something
// Cách làm: dựng 1 SQLite tạm bằng mọi file trong migrations/ → `prisma migrate diff`
// từ DB đó tới schema → ghi migrations/000N_<ten>.sql (định dạng của wrangler d1).
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const ROOT = path.resolve(import.meta.dirname, '..')
const MIGRATIONS_DIR = path.join(ROOT, 'migrations')
const TMP_DIR = path.join(ROOT, '.wrangler')
const TMP_DB = path.join(TMP_DIR, 'prisma-diff.db')

const name = (process.argv[2] ?? '').trim().replace(/[^a-z0-9_]+/gi, '_')
if (!name) {
  console.error('Thiếu tên migration: yarn db:migration:new <ten_migration>')
  process.exit(1)
}

const existing = readdirSync(MIGRATIONS_DIR)
  .filter((file) => /^\d{4}_.+\.sql$/.test(file))
  .sort()

mkdirSync(TMP_DIR, { recursive: true })
rmSync(TMP_DB, { force: true })
const db = new DatabaseSync(TMP_DB)
for (const file of existing) {
  db.exec(readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8'))
}
db.close()

const sql = execFileSync(
  'prisma',
  [
    'migrate',
    'diff',
    '--from-config-datasource',
    '--to-schema',
    'prisma/schema.prisma',
    '--script',
  ],
  {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, PRISMA_DIFF_DATABASE_URL: `file:${TMP_DB}` },
  },
)
rmSync(TMP_DB, { force: true })

if (!/\b(CREATE|ALTER|DROP|INSERT|UPDATE|DELETE)\b/i.test(sql)) {
  console.log('Schema không đổi so với migrations/ — không tạo file.')
  console.log('')
  console.log('Migration D1 nằm ở apps/api/migrations/ (không phải prisma/migrations).')
  console.log(
    existing.length
      ? `Hiện có ${existing.length} file: ${existing.join(', ')}`
      : 'Chưa có file migration nào.',
  )
  console.log('Apply lên D1 local:  yarn db:migrate:local')
  console.log('Apply lên D1 cloud:  yarn db:migrate:remote  (cần wrangler login)')
  console.log('Tạo file mới chỉ khi đã sửa prisma/schema.prisma.')
  process.exit(0)
}

const nextNumber = String(existing.length + 1).padStart(4, '0')
const fileName = `${nextNumber}_${name}.sql`
writeFileSync(path.join(MIGRATIONS_DIR, fileName), sql)
console.log(`✔ Đã tạo migrations/${fileName}`)
if (/DROP TABLE/i.test(sql)) {
  console.warn(
    '⚠ Migration có DROP TABLE (Prisma tạo lại bảng để đổi cột). Trên D1 khoá ngoại luôn bật →\n' +
      '  DROP bảng cha sẽ xoá dây chuyền dữ liệu bảng con. Hãy sửa tay thành ALTER TABLE ... ADD COLUMN\n' +
      '  hoặc copy dữ liệu sang bảng tạm trước khi apply lên cloud.',
  )
}
console.log('  Apply local:  yarn db:migrate:local')
console.log('  Apply cloud:  yarn db:migrate:remote')
