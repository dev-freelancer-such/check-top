#!/usr/bin/env node
// Tạo tài khoản super admin — dùng khi DB còn trống (production lần đầu), vì không có
// đăng ký công khai: mọi tài khoản khác do super admin tạo trên web.
//
//   ADMIN_PASSWORD='<mật khẩu mạnh>' yarn workspace @check-top/api admin:create <username>            (D1 local)
//   ADMIN_PASSWORD='<mật khẩu mạnh>' yarn workspace @check-top/api admin:create <username> --remote   (D1 cloud)
//
// Mật khẩu đọc từ biến môi trường để không nằm trong lịch sử lệnh / tham số tiến trình.
// Username đã tồn tại → báo lỗi, không ghi đè (đổi quyền user có sẵn: admin:set-role).
import { execFileSync } from 'node:child_process'
import { randomUUID, webcrypto } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const [rawUsername, ...flags] = process.argv.slice(2)
const isRemote = flags.includes('--remote')
const target = isRemote ? 'remote' : 'local'
const username = (rawUsername ?? '').trim().toLowerCase()
const password = process.env.ADMIN_PASSWORD ?? ''
const fullName = process.env.ADMIN_FULL_NAME?.trim() || username

// Phải khớp USERNAME_PATTERN / PASSWORD_MIN_LENGTH ở packages/shared
if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
  console.error('Cách dùng: ADMIN_PASSWORD=... admin:create <username> [--remote]')
  process.exit(1)
}
if (password.length < 8 || password.length > 128) {
  console.error('ADMIN_PASSWORD: 8–128 ký tự')
  process.exit(1)
}

// Phải khớp với src/lib/password.ts
const ALGORITHM = 'pbkdf2-sha256'
const ITERATIONS = 100_000
const SALT_BYTES = 16
const KEY_BITS = 256

async function hashPassword(value) {
  const salt = webcrypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const key = await webcrypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(value),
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

function d1(args, options) {
  return execFileSync(
    'yarn',
    ['wrangler', 'd1', 'execute', 'DB', `--${target}`, ...args],
    options,
  )
}

const existing = JSON.parse(
  d1(
    ['--json', '--command', `SELECT id FROM users WHERE username = ${sqlString(username)};`],
    { encoding: 'utf8' },
  ),
).flatMap((item) => item.results ?? [])
if (existing.length > 0) {
  console.error(`✘ Tài khoản "${username}" đã có (${target}). Đổi quyền: admin:set-role ${username} super_admin`)
  process.exit(1)
}

const sql = `INSERT INTO "users" ("id", "username", "full_name", "password_hash", "role", "updated_at")
VALUES (${sqlString(randomUUID())}, ${sqlString(username)}, ${sqlString(fullName)}, ${sqlString(await hashPassword(password))}, 'super_admin', CURRENT_TIMESTAMP);
`
const tempDir = mkdtempSync(path.join(tmpdir(), 'check-top-admin-'))
const sqlFile = path.join(tempDir, 'create-admin.sql')
writeFileSync(sqlFile, sql)
try {
  d1(['--file', sqlFile], { stdio: 'inherit' })
} finally {
  rmSync(tempDir, { recursive: true, force: true })
}

console.log(`\n✔ Đã tạo super admin "${username}" (${target})`)
