import { useCallback, useMemo, useState } from 'react'
import { Button, Card, CardBody } from '../../../components/ui'
import { DataTable } from '../../../components/data-table'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { hasModulePermission } from '../../../core/accessControl'
import { errorMessage } from '../../../core/api/firmApi'
import { deleteNotificationRemote, listNotificationsRemote, markAllNotificationsReadRemote, markNotificationReadRemote } from '../../../core/api/notificationApi'
import useFirmQuery from '../../../hooks/useFirmQuery'
import '../styles/notifications.css'

export default function NotificationsPage() {
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const canEdit = hasModulePermission(currentUser, 'Notifications', 'edit')
  const canDelete = hasModulePermission(currentUser, 'Notifications', 'delete')
  const [filters, setFilters] = useState({ search: '', status: 'all' })
  const fetchNotifications = useCallback((firmId) => listNotificationsRemote(firmId, { search: filters.search, page: 1, pageSize: 200 }), [filters.search])
  const { data: snapshot = { notifications: [], unread: 0 }, loading, error, refresh } = useFirmQuery(fetchNotifications, [filters.search], { initialData: { notifications: [], unread: 0 } })
  const notifications = useMemo(() => snapshot.notifications.filter((notification) => filters.status === 'all' || (filters.status === 'unread' ? !notification.read : notification.read)), [filters.status, snapshot.notifications])
  const act = async (operation) => { if (!currentFirmId) return; try { await operation(currentFirmId); await refresh() } catch (cause) { console.error(errorMessage(cause, 'Notification action failed')) } }
  const markRead = (id) => act(async (firmId) => { await markNotificationReadRemote(firmId, id) })
  const markAll = () => act(markAllNotificationsReadRemote)
  const remove = (id) => act(async (firmId) => { await deleteNotificationRemote(firmId, id) })
  const columns = [
    { id: 'createdAt', header: 'Date', accessor: 'createdAt', width: '150px', cell: (row) => row.createdAt ? new Date(row.createdAt).toLocaleString('en-IN') : '—' },
    { id: 'read', header: 'Status', accessor: 'read', width: '90px', cell: (row) => row.read ? 'Read' : 'Unread' },
    { id: 'title', header: 'Title', accessor: 'title', minWidth: '220px' },
    { id: 'body', header: 'Description', accessor: 'body', minWidth: '260px' },
    { id: 'type', header: 'Type', accessor: 'type', width: '130px' },
    { id: 'actions', header: 'Actions', width: '160px', sortable: false, cell: (row) => <div className="notifications-actions">{canEdit && !row.read && <Button size="sm" variant="ghost" onClick={() => markRead(row.id)}>Mark Read</Button>}{canDelete && <Button size="sm" variant="ghost" onClick={() => remove(row.id)}>Delete</Button>}</div> },
  ]
  return <div className="notifications-page"><header className="notifications-header"><div className="notifications-header__top"><div className="notifications-header__text"><p className="notifications-header__eyebrow"><span aria-hidden="true">#</span> Notifications</p><h1 className="notifications-header__title">Notifications</h1><p className="notifications-header__description">{snapshot.unread} unread notifications.</p></div><div className="notifications-header__actions"><Button variant="secondary" onClick={markAll} disabled={!canEdit || loading}>Mark All Read</Button><Button variant="secondary" onClick={refresh} disabled={loading}>Refresh</Button></div></div></header>{error && <p className="notifications-error" role="alert">Could not load notifications: {errorMessage(error)}</p>}<Card><CardBody><div className="notifications-filters"><input placeholder="Search notifications" value={filters.search} onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))} /><select value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}><option value="all">All statuses</option><option value="unread">Unread</option><option value="read">Read</option></select></div><DataTable data={notifications} columns={columns} getRowId={(row) => row.id} loading={loading} minWidth={950} /></CardBody></Card></div>
}
