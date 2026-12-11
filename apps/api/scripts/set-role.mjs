#!/usr/bin/env node
// Đặt role cho 1 tài khoản đã có (cứu hộ khi không còn super admin nào đăng nhập được).
// DB trống, chưa có tài khoản nào → dùng admin:create.
//
//   yarn workspace @check-top/api admin:set-role <username> super_admin           (D1 local)
//   yarn workspace @check-top/api admin:set-role <username> super_admin --remote  (D1 cloud)
import { execFileSync } from 'node:child_process'

const [rawUsername, role, ...flags] = process.argv.slice(2)
const isRemote = flags.includes('--remote')
const username = (rawUsername ?? '').trim().toLowerCase()

// Phải khớp USERNAME_PATTERN / USER_ROLES ở packages/shared
if (!/^[a-z0-9._-]{3,32}$/.test(username) || !['staff', 'super_admin'].includes(role)) {
  console.error('Cách dùng: admin:set-role <username> <staff|super_admin> [--remote]')
  process.exit(1)
}

// username đã qua regex [a-z0-9._-] → không có ký tự nháy, an toàn khi ghép SQL
const sql = `UPDATE users SET role = '${role}', updated_at = CURRENT_TIMESTAMP WHERE username = '${username}'; SELECT username, role, is_active FROM users WHERE username = '${username}';`
const output = execFileSync(
  'yarn',
  ['wrangler', 'd1', 'execute', 'DB', isRemote ? '--remote' : '--local', '--json', '--command', sql],
  { encoding: 'utf8' },
)
const results = JSON.parse(output).flatMap((item) => item.results ?? [])
const user = results.find((row) => row.username === username)
if (!user) {
  console.error(`✘ Không có tài khoản "${username}" (${isRemote ? 'remote' : 'local'})`)
  process.exit(1)
}
console.log(`✔ ${username} → ${user.role} (${isRemote ? 'remote' : 'local'})`)
console.log('  Có hiệu lực ngay ở request kế tiếp (API đọc role từ DB mỗi request).')
