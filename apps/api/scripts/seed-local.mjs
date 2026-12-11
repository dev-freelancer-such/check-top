// Tạo (hoặc đặt lại mật khẩu) tài khoản demo trong D1 LOCAL để đăng nhập khi dev.
// Chỉ chạy với `--local` — không bao giờ ghi vào database remote/production.
//
//   yarn db:seed:local                      → admin / admin1234 (super_admin)
//   SEED_USERNAME=colin SEED_PASSWORD=12345678 SEED_ROLE=staff yarn db:seed:local
import { execFileSync } from 'node:child_process'
import { randomUUID, webcrypto } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const USERNAME = (process.env.SEED_USERNAME ?? 'admin').trim().toLowerCase()
const PASSWORD = process.env.SEED_PASSWORD ?? 'admin1234'
const FULL_NAME = process.env.SEED_FULL_NAME ?? 'Admin'
// Phải khớp USER_ROLES ở packages/shared
const ROLE = process.env.SEED_ROLE ?? 'super_admin'
if (!['staff', 'super_admin'].includes(ROLE)) {
  throw new Error('SEED_ROLE: staff | super_admin')
}

// Phải khớp với src/lib/password.ts
const ALGORITHM = 'pbkdf2-sha256'
const ITERATIONS = 100_000
const SALT_BYTES = 16
const KEY_BITS = 256

if (!/^[a-z0-9._-]{3,32}$/.test(USERNAME)) {
  throw new Error('SEED_USERNAME: 3–32 ký tự, chỉ chữ, số, . _ -')
}
if (PASSWORD.length < 8) {
  throw new Error('SEED_PASSWORD: tối thiểu 8 ký tự')
}

async function hashPassword(password) {
  const salt = webcrypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const key = await webcrypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bits = await webcrypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS },
    key,
    KEY_BITS,
  )
  return [
    ALGORITHM,
    ITERATIONS,
    Buffer.from(salt).toString('base64'),
    Buffer.from(bits).toString('base64'),
  ].join('$')
}

function sqlString(value) {
  return `'${String(value).replaceAll("'", "''")}'`
}

const passwordHash = await hashPassword(PASSWORD)
const sql = `INSERT INTO "users" ("id", "username", "full_name", "password_hash", "role", "updated_at")
VALUES (${sqlString(randomUUID())}, ${sqlString(USERNAME)}, ${sqlString(FULL_NAME)}, ${sqlString(passwordHash)}, ${sqlString(ROLE)}, CURRENT_TIMESTAMP)
ON CONFLICT ("username") DO UPDATE SET
  "password_hash" = excluded."password_hash",
  "role" = excluded."role",
  "is_active" = true,
  "disabled_at" = NULL,
  "disabled_reason" = NULL,
  "failed_login_count" = 0,
  "locked_until" = NULL,
  "updated_at" = CURRENT_TIMESTAMP;
`

const tempDir = mkdtempSync(path.join(tmpdir(), 'check-top-seed-'))
const sqlFile = path.join(tempDir, 'seed.sql')
writeFileSync(sqlFile, sql)
try {
  execFileSync(
    'yarn',
    ['wrangler', 'd1', 'execute', 'DB', '--local', '--file', sqlFile],
    { stdio: 'inherit' },
  )
} finally {
  rmSync(tempDir, { recursive: true, force: true })
}

console.log(`\n✔ Tài khoản local: ${USERNAME} / ${PASSWORD} (${ROLE})`)
