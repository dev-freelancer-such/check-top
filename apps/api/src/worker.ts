import { httpServerHandler } from 'cloudflare:node'

import { createApp } from './app.ts'
import { prisma } from './lib/prisma.ts'

/**
 * Express chạy trên Workers qua `nodejs_compat`: listen 1 port ảo trong isolate,
 * `httpServerHandler` chuyển mỗi request `/api/*` vào server đó.
 * Request khác (FE) được Workers Assets trả trực tiếp, không vào đây.
 */
const INTERNAL_PORT = 8080

createApp().listen(INTERNAL_PORT)

const httpHandler = httpServerHandler({ port: INTERNAL_PORT })

export default {
  ...httpHandler,
  /** Cron (wrangler.jsonc `triggers.crons`): dọn phiên đăng nhập đã hết hạn. */
  async scheduled(_controller, _env, ctx) {
    ctx.waitUntil(
      prisma.session
        .deleteMany({ where: { expiresAt: { lt: new Date() } } })
        .then(({ count }) => console.log(`Đã dọn ${count} phiên hết hạn`)),
    )
  },
} satisfies ExportedHandler<Env>
