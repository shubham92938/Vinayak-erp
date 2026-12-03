import { deleteOne, getPath, postAction, updateOne } from './firmApi'
import { normalizeNotification } from './normalizers'

export async function listNotificationsRemote(firmId, params = {}) {
  const result = await getPath(firmId, 'notifications', params)
  const payload = result.data ?? {}
  const nested = payload.data && typeof payload.data === 'object' ? payload.data : payload
  const rows = Array.isArray(nested)
    ? nested
    : nested.notifications ?? nested.items ?? nested.rows ?? []
  return {
    ...(typeof nested === 'object' && !Array.isArray(nested) ? nested : {}),
    notifications: (Array.isArray(rows) ? rows : []).map(normalizeNotification),
    unread: Number(nested.unread ?? nested.unreadCount ?? payload.unread ?? 0),
    meta: result.meta ?? nested.meta ?? nested.pagination,
  }
}

export function markNotificationReadRemote(firmId, id) {
  return updateOne(firmId, 'notifications', `${id}/read`, {}, normalizeNotification)
}

export function markAllNotificationsReadRemote(firmId) {
  return postAction(firmId, 'notifications/read-all', {}, (value) => value)
}

export function deleteNotificationRemote(firmId, id) {
  return deleteOne(firmId, 'notifications', id)
}
