import { desc, eq } from 'drizzle-orm'
import { getDb } from '../../db'
import { auditLogs, users } from '../../db/schema'
import { requirePlatformAdmin } from '../../utils/tenant'

export default defineEventHandler(async (event) => {
  await requirePlatformAdmin(event, 'admin.audit.view')
  const rows = await getDb().select({ log: auditLogs, actorEmail: users.email }).from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.actorUserId)).orderBy(desc(auditLogs.createdAt)).limit(200)
  return { events: rows.map(({ log, actorEmail }) => ({ ...log, actorEmail })) }
})
