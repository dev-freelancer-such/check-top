// Cloudflare Workers Builds chạy `npx wrangler deploy` ở root monorepo.
// Wrangler đọc `.wrangler/deploy/config.json` ở root để biết config thật nằm ở apps/api.
import { mkdirSync, writeFileSync } from 'node:fs'

mkdirSync('.wrangler/deploy', { recursive: true })
writeFileSync(
  '.wrangler/deploy/config.json',
  JSON.stringify({ configPath: '../../apps/api/wrangler.jsonc' }, null, 2),
)
console.log('Wrote .wrangler/deploy/config.json → apps/api/wrangler.jsonc')
