import { z } from 'zod'

import {
  DISPLAY_NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
  USERNAME_PATTERN,
} from './constants.ts'
import { listQuerySchema, paginatedSchema } from './pagination.schema.ts'

/**
 * Phân quyền + quản lý user (chỉ super_admin):
 *   GET   /admin/users                      ?page&pageSize&q&sort&order&role&status → Paginated<AdminUser>
 *   POST  /admin/users                      body CreateAdminUser → AdminUser (409 trùng username)
 *   PATCH /admin/users/:id                  body UpdateAdminUser → AdminUser
 *   POST  /admin/users/:id/revoke-sessions  → 204 (đăng xuất mọi thiết bị)
 *   DELETE /admin/users/:id                 → 204 (xoá tài khoản + toàn bộ dữ liệu)
 * Tài khoản chỉ do super admin tạo — không có đăng ký công khai.
 * Role khác super_admin gọi /admin/* → 403 `{ code: 'FORBIDDEN' }`.
 */

export const USER_ROLES = ['super_admin', 'staff'] as const
export type UserRole = (typeof USER_ROLES)[number]

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super admin',
  staff: 'Staff',
}

/** Role cũ / lạ (VD "Owner" trước khi phân quyền) coi như staff. */
export function toUserRole(role: string | null | undefined): UserRole {
  return role === 'super_admin' ? 'super_admin' : 'staff'
}

export function isSuperAdmin(role: string | null | undefined): boolean {
  return toUserRole(role) === 'super_admin'
}

/** Mã lỗi 403 trong body `{ message, code }`. */
export const ACCESS_ERROR_CODES = {
  /** Tài khoản bị super admin khoá — không đăng nhập / refresh được */
  ACCOUNT_DISABLED: 'ACCOUNT_DISABLED',
  /** Không đủ quyền (VD staff gọi /admin/*) */
  FORBIDDEN: 'FORBIDDEN',
} as const

/** Ghi chú lý do khoá tài khoản (hiện trong bảng quản lý user). */
export const DISABLED_REASON_MAX_LENGTH = 200

export const USER_STATUSES = ['active', 'disabled'] as const
export type UserStatus = (typeof USER_STATUSES)[number]

export const USER_ADMIN_MESSAGES = {
  usernameRequired: 'Nhập tên tài khoản',
  usernameTooShort: `Tối thiểu ${USERNAME_MIN_LENGTH} ký tự`,
  usernameTooLong: `Tối đa ${USERNAME_MAX_LENGTH} ký tự`,
  usernameInvalid: 'Chỉ dùng chữ, số, dấu chấm, gạch dưới, gạch ngang',
  passwordTooShort: `Mật khẩu tối thiểu ${PASSWORD_MIN_LENGTH} ký tự`,
  passwordTooLong: `Mật khẩu tối đa ${PASSWORD_MAX_LENGTH} ký tự`,
  fullNameTooLong: `Tên hiển thị tối đa ${DISPLAY_NAME_MAX_LENGTH} ký tự`,
  usernameTaken: 'Tên tài khoản đã được dùng',
  cannotChangeSelf: 'Không thể tự khoá hoặc tự hạ quyền tài khoản của bạn',
  cannotDeleteSelf: 'Không thể tự xoá tài khoản của bạn tại đây',
  lastSuperAdmin: 'Phải còn ít nhất 1 super admin đang hoạt động',
  accountDisabled:
    'Tài khoản đã bị khoá. Liên hệ quản trị viên để được mở lại.',
  forbidden: 'Bạn không có quyền thực hiện thao tác này',
  emptyUpdate: 'Không có thay đổi nào',
  disabledReasonTooLong: `Lý do khoá tối đa ${DISABLED_REASON_MAX_LENGTH} ký tự`,
  userNotFound: 'User không tồn tại',
} as const

const M = USER_ADMIN_MESSAGES

const adminUsernameSchema = z
  .string()
  .trim()
  .min(1, M.usernameRequired)
  .min(USERNAME_MIN_LENGTH, M.usernameTooShort)
  .max(USERNAME_MAX_LENGTH, M.usernameTooLong)
  .regex(USERNAME_PATTERN, M.usernameInvalid)
  .transform((username) => username.toLowerCase())

const adminFullNameSchema = z
  .string()
  .trim()
  .max(DISPLAY_NAME_MAX_LENGTH, M.fullNameTooLong)

export const userRoleSchema = z.enum(USER_ROLES)

/** 1 user trong bảng quản lý (GET /admin/users). */
export const adminUserSchema = z.object({
  id: z.string().min(1),
  username: z.string(),
  fullName: z.string(),
  role: userRoleSchema.catch('staff'),
  isActive: z.boolean(),
  /** ISO string */
  createdAt: z.iso.datetime(),
  lastLoginAt: z.iso.datetime().nullable(),
  disabledAt: z.iso.datetime().nullable(),
  disabledReason: z.string().nullable().default(null),
  groupCount: z.number().int().nonnegative(),
  runCount: z.number().int().nonnegative(),
  activeSessionCount: z.number().int().nonnegative(),
})

export const ADMIN_USER_SORT_FIELDS = [
  'createdAt',
  'username',
  'lastLoginAt',
] as const

export const adminUserListQuerySchema = listQuerySchema(
  ADMIN_USER_SORT_FIELDS,
  'createdAt',
).extend({
  role: userRoleSchema.optional().catch(undefined),
  status: z.enum(USER_STATUSES).optional().catch(undefined),
})

export const adminUserPageSchema = paginatedSchema(adminUserSchema)

/** Super admin tạo tài khoản (POST /admin/users). */
export const createAdminUserSchema = z.object({
  username: adminUsernameSchema,
  password: z
    .string()
    .min(PASSWORD_MIN_LENGTH, M.passwordTooShort)
    .max(PASSWORD_MAX_LENGTH, M.passwordTooLong),
  /** Trống → dùng username */
  fullName: adminFullNameSchema.optional(),
  role: userRoleSchema.default('staff'),
})

/** Super admin sửa user (PATCH /admin/users/:id) — gửi field nào sửa field đó. */
export const updateAdminUserSchema = z
  .object({
    fullName: adminFullNameSchema.min(1).optional(),
    role: userRoleSchema.optional(),
    /** `false` = khoá đăng nhập (đăng xuất ngay mọi thiết bị) */
    isActive: z.boolean().optional(),
    /** Chỉ dùng khi khoá (`isActive: false`) */
    disabledReason: z
      .string()
      .trim()
      .max(DISABLED_REASON_MAX_LENGTH, M.disabledReasonTooLong)
      .optional(),
  })
  .refine(
    (input) => Object.values(input).some((value) => value !== undefined),
    {
      message: M.emptyUpdate,
    },
  )

/** Chủ sở hữu dữ liệu — super admin thấy kèm ở group / lượt kiểm tra. */
export const ownerSchema = z.object({
  id: z.string(),
  username: z.string(),
  fullName: z.string(),
})

export type AdminUser = z.infer<typeof adminUserSchema>
export type AdminUserSortField = (typeof ADMIN_USER_SORT_FIELDS)[number]
export type AdminUserListQuery = z.output<typeof adminUserListQuerySchema>
export type AdminUserPage = z.infer<typeof adminUserPageSchema>
export type CreateAdminUserBody = z.input<typeof createAdminUserSchema>
export type CreateAdminUserInput = z.output<typeof createAdminUserSchema>
export type UpdateAdminUserInput = z.output<typeof updateAdminUserSchema>
export type Owner = z.infer<typeof ownerSchema>

// ─── Nhật ký thao tác của super admin ────────────────────────────────────────

/**
 * GET /admin/audit-logs?page&pageSize&userId → Paginated<AdminAuditLog>
 * Ghi khi: tạo user, sửa tên, đổi role, khoá / mở khoá, đăng xuất mọi thiết bị.
 */
export const ADMIN_AUDIT_ACTIONS = [
  'user.create',
  'user.update_name',
  'user.change_role',
  'user.disable',
  'user.enable',
  'user.revoke_sessions',
  'user.delete',
] as const
export type AdminAuditAction = (typeof ADMIN_AUDIT_ACTIONS)[number]

export const ADMIN_AUDIT_ACTION_LABELS: Record<AdminAuditAction, string> = {
  'user.create': 'Tạo tài khoản',
  'user.update_name': 'Đổi tên hiển thị',
  'user.change_role': 'Đổi quyền',
  'user.disable': 'Khoá đăng nhập',
  'user.enable': 'Mở khoá đăng nhập',
  'user.revoke_sessions': 'Đăng xuất mọi thiết bị',
  'user.delete': 'Xoá tài khoản',
}

const auditUserRefSchema = z.object({ id: z.string(), username: z.string() })

export const adminAuditLogSchema = z.object({
  id: z.string(),
  action: z.enum(ADMIN_AUDIT_ACTIONS),
  /** null = người thao tác đã bị xoá tài khoản */
  actor: auditUserRefSchema.nullable(),
  /** null = user bị tác động đã bị xoá tài khoản */
  targetUser: auditUserRefSchema.nullable(),
  /** VD `{ from: 'staff', to: 'super_admin' }`, `{ reason: '…' }` */
  detail: z.record(z.string(), z.unknown()),
  /** ISO string */
  createdAt: z.iso.datetime(),
})

export const adminAuditLogListQuerySchema = listQuerySchema(
  ['createdAt'] as const,
  'createdAt',
).extend({
  userId: z.uuid().optional().catch(undefined),
})

export const adminAuditLogPageSchema = paginatedSchema(adminAuditLogSchema)

export type AdminAuditLog = z.infer<typeof adminAuditLogSchema>
export type AdminAuditLogListQuery = z.output<
  typeof adminAuditLogListQuerySchema
>

/** `?userId=` — super admin lọc dữ liệu theo 1 user (group, lượt kiểm tra, phân tích). */
export const ownerFilterQuerySchema = z.object({
  userId: z.uuid().optional().catch(undefined),
})
