import {
  toPaginated,
  toUserRole,
  USER_ADMIN_MESSAGES,
  type AdminAuditAction,
  type AdminUser,
  type AdminUserListQuery,
  type AuthUser,
  type CreateAdminUserInput,
  type Paginated,
  type UpdateAdminUserInput,
} from '@check-top/shared'

import type { Prisma } from '../../generated/prisma/client.ts'
import { HttpError } from '../../lib/http-error.ts'
import { hashPassword } from '../../lib/password.ts'
import { prisma } from '../../lib/prisma.ts'

/**
 * Quản lý tài khoản — chỉ super admin gọi được (chặn ở router).
 * Quy tắc: không tự khoá / tự hạ quyền / tự xoá; luôn còn ≥ 1 super admin đang hoạt động.
 * Mọi thao tác ghi vào `admin_audit_logs`.
 */

function adminUserSelect(now: Date) {
  return {
    id: true,
    username: true,
    fullName: true,
    role: true,
    isActive: true,
    createdAt: true,
    lastLoginAt: true,
    disabledAt: true,
    disabledReason: true,
    _count: {
      select: {
        groups: true,
        runs: true,
        sessions: { where: { expiresAt: { gt: now } } },
      },
    },
  } satisfies Prisma.UserSelect
}

type AdminUserRow = Prisma.UserGetPayload<{
  select: ReturnType<typeof adminUserSelect>
}>

function toAdminUser(row: AdminUserRow): AdminUser {
  return {
    id: row.id,
    username: row.username,
    fullName: row.fullName,
    role: toUserRole(row.role),
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    lastLoginAt: row.lastLoginAt?.toISOString() ?? null,
    disabledAt: row.disabledAt?.toISOString() ?? null,
    disabledReason: row.disabledReason,
    groupCount: row._count.groups,
    runCount: row._count.runs,
    activeSessionCount: row._count.sessions,
  }
}

function userNotFound(): HttpError {
  return new HttpError(404, USER_ADMIN_MESSAGES.userNotFound)
}

async function findTarget(id: string) {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      username: true,
      fullName: true,
      role: true,
      isActive: true,
    },
  })
  if (!user) throw userNotFound()
  return user
}

async function getAdminUser(id: string): Promise<AdminUser> {
  const row = await prisma.user.findUnique({
    where: { id },
    select: adminUserSelect(new Date()),
  })
  if (!row) throw userNotFound()
  return toAdminUser(row)
}

/** Target là super admin đang hoạt động duy nhất → chặn khoá / hạ quyền / xoá. */
async function assertNotLastSuperAdmin(target: {
  role: string
  isActive: boolean
}): Promise<void> {
  if (toUserRole(target.role) !== 'super_admin' || !target.isActive) return
  const activeSuperAdmins = await prisma.user.count({
    where: { role: 'super_admin', isActive: true },
  })
  if (activeSuperAdmins <= 1) {
    throw new HttpError(409, USER_ADMIN_MESSAGES.lastSuperAdmin)
  }
}

async function writeAudit(
  actor: AuthUser,
  target: { id: string; username: string } | null,
  action: AdminAuditAction,
  detail: Record<string, unknown> = {},
): Promise<void> {
  await prisma.adminAuditLog.create({
    data: {
      actorId: actor.id,
      actorUsername: actor.username,
      targetUserId: target?.id ?? null,
      targetUsername: target?.username ?? null,
      action,
      detail: JSON.stringify(detail),
    },
  })
}

export async function listUsers(
  query: AdminUserListQuery,
): Promise<Paginated<AdminUser>> {
  const needle = query.q?.toLowerCase()
  const where: Prisma.UserWhereInput = {
    ...(query.role === 'super_admin'
      ? { role: 'super_admin' }
      : query.role === 'staff'
        ? { role: { not: 'super_admin' } }
        : {}),
    ...(query.status ? { isActive: query.status === 'active' } : {}),
    ...(needle
      ? {
          OR: [
            { username: { contains: needle } },
            { fullName: { contains: query.q } },
          ],
        }
      : {}),
  }
  const [rows, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: adminUserSelect(new Date()),
      orderBy: [{ [query.sort]: query.order }, { id: 'asc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.user.count({ where }),
  ])
  return toPaginated(rows.map(toAdminUser), total, query)
}

export async function createUser(
  actor: AuthUser,
  input: CreateAdminUserInput,
): Promise<AdminUser> {
  const existing = await prisma.user.findUnique({
    where: { username: input.username },
    select: { id: true },
  })
  if (existing) throw new HttpError(409, USER_ADMIN_MESSAGES.usernameTaken)
  const user = await prisma.user.create({
    data: {
      username: input.username,
      fullName: input.fullName || input.username,
      passwordHash: await hashPassword(input.password),
      role: input.role,
    },
    select: { id: true, username: true },
  })
  await writeAudit(actor, user, 'user.create', { role: input.role })
  return getAdminUser(user.id)
}

export async function updateUser(
  actor: AuthUser,
  id: string,
  input: UpdateAdminUserInput,
): Promise<AdminUser> {
  const target = await findTarget(id)
  const currentRole = toUserRole(target.role)
  const isDemoting = input.role === 'staff' && currentRole === 'super_admin'
  const isDisabling = input.isActive === false && target.isActive
  const isEnabling = input.isActive === true && !target.isActive
  const isRenaming =
    input.fullName !== undefined && input.fullName !== target.fullName
  const isChangingRole = input.role !== undefined && input.role !== currentRole

  if (id === actor.id && (isDemoting || isDisabling)) {
    throw new HttpError(400, USER_ADMIN_MESSAGES.cannotChangeSelf)
  }
  if (isDemoting || isDisabling) await assertNotLastSuperAdmin(target)

  await prisma.user.update({
    where: { id },
    data: {
      ...(isRenaming ? { fullName: input.fullName } : {}),
      ...(isChangingRole ? { role: input.role } : {}),
      ...(isDisabling
        ? {
            isActive: false,
            disabledAt: new Date(),
            disabledReason: input.disabledReason || null,
          }
        : {}),
      ...(isEnabling
        ? { isActive: true, disabledAt: null, disabledReason: null }
        : {}),
    },
  })
  // Khoá → đăng xuất ngay mọi thiết bị (requireAuth cũng chặn user bị khoá)
  if (isDisabling) await prisma.session.deleteMany({ where: { userId: id } })

  if (isRenaming) {
    await writeAudit(actor, target, 'user.update_name', {
      from: target.fullName,
      to: input.fullName,
    })
  }
  if (isChangingRole) {
    await writeAudit(actor, target, 'user.change_role', {
      from: currentRole,
      to: input.role,
    })
  }
  if (isDisabling) {
    await writeAudit(actor, target, 'user.disable', {
      reason: input.disabledReason || null,
    })
  }
  if (isEnabling) await writeAudit(actor, target, 'user.enable')
  return getAdminUser(id)
}

export async function revokeUserSessions(
  actor: AuthUser,
  id: string,
): Promise<void> {
  const target = await findTarget(id)
  await prisma.session.deleteMany({ where: { userId: id } })
  await writeAudit(actor, target, 'user.revoke_sessions')
}

/** Xoá tài khoản — cascade xoá phiên, group, lịch sử, số liệu phân tích. */
export async function deleteUser(actor: AuthUser, id: string): Promise<void> {
  if (id === actor.id) {
    throw new HttpError(400, USER_ADMIN_MESSAGES.cannotDeleteSelf)
  }
  const target = await findTarget(id)
  await assertNotLastSuperAdmin(target)
  await prisma.user.delete({ where: { id } })
  // Ghi sau khi xoá: target_user_id = NULL, còn giữ username đã chụp
  await writeAudit(actor, null, 'user.delete', { username: target.username })
}
