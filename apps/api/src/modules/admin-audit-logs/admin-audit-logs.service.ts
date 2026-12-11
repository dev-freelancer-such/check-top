import {
  ADMIN_AUDIT_ACTIONS,
  toPaginated,
  type AdminAuditLog,
  type AdminAuditLogListQuery,
  type Paginated,
} from '@check-top/shared'

import type { Prisma } from '../../generated/prisma/client.ts'
import { prisma } from '../../lib/prisma.ts'

const AUDIT_LOG_SELECT = {
  id: true,
  action: true,
  actorId: true,
  actorUsername: true,
  targetUserId: true,
  targetUsername: true,
  detail: true,
  createdAt: true,
} satisfies Prisma.AdminAuditLogSelect

type AuditLogRow = Prisma.AdminAuditLogGetPayload<{
  select: typeof AUDIT_LOG_SELECT
}>

function parseDetail(raw: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(raw)
    return typeof parsed === 'object' &&
      parsed !== null &&
      !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {}
  } catch {
    return {}
  }
}

function toAuditLog(row: AuditLogRow): AdminAuditLog | null {
  const action = ADMIN_AUDIT_ACTIONS.find((item) => item === row.action)
  if (!action) return null
  return {
    id: row.id,
    action,
    actor: row.actorId
      ? { id: row.actorId, username: row.actorUsername }
      : null,
    targetUser:
      row.targetUserId && row.targetUsername
        ? { id: row.targetUserId, username: row.targetUsername }
        : null,
    detail: parseDetail(row.detail),
    createdAt: row.createdAt.toISOString(),
  }
}

/** Nhật ký thao tác của super admin, mới nhất trước; `userId` lọc theo user bị tác động. */
export async function listAuditLogs(
  query: AdminAuditLogListQuery,
): Promise<Paginated<AdminAuditLog>> {
  const where: Prisma.AdminAuditLogWhereInput = query.userId
    ? { targetUserId: query.userId }
    : {}
  const [rows, total] = await Promise.all([
    prisma.adminAuditLog.findMany({
      where,
      select: AUDIT_LOG_SELECT,
      orderBy: [{ createdAt: query.order }, { id: 'asc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.adminAuditLog.count({ where }),
  ])
  const items = rows
    .map(toAuditLog)
    .filter((log): log is AdminAuditLog => log !== null)
  return toPaginated(items, total, query)
}
