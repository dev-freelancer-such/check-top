import { z } from 'zod'

/** `/:id` — mọi id trong DB là UUID. */
export const idParamSchema = z.object({ id: z.uuid('Id không hợp lệ') })
