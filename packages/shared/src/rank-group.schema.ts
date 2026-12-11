import { z } from 'zod'

import {
  GROUP_NAME_MAX_LENGTH,
  MAX_DOMAINS,
  MAX_KEYWORDS,
} from './constants.ts'
import { domainSchema } from './domain.ts'
import { ownerSchema } from './user-admin.schema.ts'
import { listQuerySchema, paginatedSchema } from './pagination.schema.ts'

export const RANK_GROUP_VALIDATION_MESSAGES = {
  nameRequired: 'Nhập tên group',
  nameTooLong: `Tên group tối đa ${GROUP_NAME_MAX_LENGTH} ký tự`,
  tooManyDomains: `Tối đa ${MAX_DOMAINS} domain`,
  tooManyKeywords: `Tối đa ${MAX_KEYWORDS} keyword`,
  empty: 'Group cần ít nhất 1 domain hoặc 1 keyword',
  nothingToUpdate: 'Không có gì để cập nhật',
} as const

const M = RANK_GROUP_VALIDATION_MESSAGES

/** Lỗi nghiệp vụ group — API và mock ở web trả đúng các câu này. */
export const RANK_GROUP_ERROR_MESSAGES = {
  nameTaken: 'Tên group đã tồn tại',
  notFound: 'Group không còn tồn tại',
  conflict: 'Group vừa được sửa ở nơi khác. Tải lại rồi sửa tiếp.',
} as const

/** Bỏ dòng trống + trùng, giữ thứ tự. */
function uniqueList(max: number, message: string) {
  return z
    .array(z.string().trim())
    .transform((items) => [...new Set(items.filter(Boolean))])
    .pipe(z.array(z.string()).max(max, message))
}

/** Domain: chuẩn hoá từng dòng (URL → domain), sai định dạng → lỗi, rồi bỏ trùng. */
function uniqueDomainList(max: number, message: string) {
  return z
    .array(z.string().trim())
    .transform((items) => items.filter(Boolean))
    .pipe(z.array(domainSchema))
    .transform((domains) => [...new Set(domains)])
    .pipe(z.array(z.string()).max(max, message))
}

export const rankGroupNameSchema = z
  .string()
  .trim()
  .min(1, M.nameRequired)
  .max(GROUP_NAME_MAX_LENGTH, M.nameTooLong)

const domainListSchema = uniqueDomainList(MAX_DOMAINS, M.tooManyDomains)
const keywordListSchema = uniqueList(MAX_KEYWORDS, M.tooManyKeywords)

/** Tạo group (POST /rank-groups). */
export const rankGroupDraftSchema = z
  .object({
    name: rankGroupNameSchema,
    domains: domainListSchema,
    keywords: keywordListSchema,
  })
  .refine((group) => group.domains.length + group.keywords.length > 0, {
    message: M.empty,
  })

/**
 * Sửa group (PUT /rank-groups/:id) — gửi field nào sửa field đó (ít nhất 1 field).
 * "Không được rỗng sau khi sửa" cần dữ liệu hiện tại → API kiểm tra ở service.
 */
export const rankGroupUpdateSchema = z
  .object({
    name: rankGroupNameSchema.optional(),
    domains: domainListSchema.optional(),
    keywords: keywordListSchema.optional(),
    /**
     * `updatedAt` của group lúc mở form. Khác bản trên server (đã bị sửa ở tab /
     * máy khác) → 409 thay vì ghi đè. Không gửi = ghi đè luôn.
     */
    expectedUpdatedAt: z.iso.datetime().optional(),
  })
  .refine(
    (patch) =>
      patch.name !== undefined ||
      patch.domains !== undefined ||
      patch.keywords !== undefined,
    { message: M.nothingToUpdate },
  )

/** Group trả về từ API. */
export const rankGroupSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  domains: z.array(z.string()),
  keywords: z.array(z.string()),
  /** ISO string */
  updatedAt: z.string(),
  /** Chủ group — API luôn trả; super admin dùng để biết group của ai */
  owner: ownerSchema.optional(),
})

/** GET /rank-groups?page&pageSize&q&sort&order — `q` tìm theo tên, domain, keyword */
export const RANK_GROUP_SORT_FIELDS = [
  'updatedAt',
  'createdAt',
  'name',
] as const
export const rankGroupListQuerySchema = listQuerySchema(
  RANK_GROUP_SORT_FIELDS,
  'updatedAt',
).extend({
  /** Chỉ super admin: lọc group của 1 user (không có = mọi user). Staff bị bỏ qua. */
  userId: z.uuid().optional().catch(undefined),
})
export const rankGroupPageSchema = paginatedSchema(rankGroupSchema)

/** Số group tối đa xoá trong 1 lần (POST /rank-groups/bulk-delete). */
export const MAX_BULK_DELETE = 100

/** POST /rank-groups/bulk-delete */
export const rankGroupBulkDeleteSchema = z.object({
  ids: z
    .array(z.string().min(1))
    .min(1, 'Chọn ít nhất 1 group')
    .max(MAX_BULK_DELETE, `Tối đa ${MAX_BULK_DELETE} group mỗi lần`)
    .transform((ids) => [...new Set(ids)]),
})

export const rankGroupBulkDeleteResultSchema = z.object({
  deleted: z.number().int().nonnegative(),
})

/** So trùng tên group: không phân biệt hoa thường (kể cả chữ có dấu). */
export function getGroupNameKey(name: string): string {
  return name.trim().toLocaleLowerCase('vi')
}

/**
 * Khoá sắp xếp tên theo bảng chữ cái tiếng Việt: so theo mã ký tự thì "Đ" (U+0110)
 * đứng sau "Z". Bỏ dấu + đ→d để "Điện" nằm cạnh "Dịch", trước "Khác".
 */
export function getGroupNameSortKey(name: string): string {
  return name
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
}

/** Tên bản sao: "Tên (bản sao)", "Tên (bản sao 2)"… — chọn tên đầu tiên chưa dùng. */
export function getDuplicateGroupName(
  name: string,
  isTaken: (candidate: string) => boolean,
): string {
  const base = name.replace(/ \(bản sao(?: \d+)?\)$/, '')
  for (let index = 1; ; index += 1) {
    const suffix = index === 1 ? ' (bản sao)' : ` (bản sao ${index})`
    const candidate = `${base.slice(0, GROUP_NAME_MAX_LENGTH - suffix.length)}${suffix}`
    if (!isTaken(candidate)) return candidate
  }
}

export type RankGroupDraft = z.output<typeof rankGroupDraftSchema>
export type RankGroupUpdate = z.output<typeof rankGroupUpdateSchema>
/** Body gửi lên PUT (trước transform) */
export type RankGroupUpdateBody = z.input<typeof rankGroupUpdateSchema>
export type RankGroup = z.infer<typeof rankGroupSchema>
export type RankGroupSortField = (typeof RANK_GROUP_SORT_FIELDS)[number]
export type RankGroupBulkDelete = z.output<typeof rankGroupBulkDeleteSchema>
export type RankGroupListQuery = z.output<typeof rankGroupListQuerySchema>
export type RankGroupPage = z.infer<typeof rankGroupPageSchema>
