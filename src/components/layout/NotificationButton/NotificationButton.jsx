import { useCallback } from 'react'
import { Bell } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../ui'
import { useFirmContext } from '../../../context/hooks'
import { getWorkspaceRoutePath } from '../../../config/navigation'
import { listNotificationsRemote } from '../../../core/api/notificationApi'
import useFirmQuery from '../../../hooks/useFirmQuery'
import './NotificationButton.css'

export default function NotificationButton() {
  const navigate = useNavigate()
  const { currentFirmId } = useFirmContext()
  const fetchNotifications = useCallback((firmId) => listNotificationsRemote(firmId, { page: 1, pageSize: 1 }), [])
  const { data } = useFirmQuery(fetchNotifications, [], { initialData: { unread: 0, notifications: [] } })
  const unread = Number(data?.unread ?? 0)
  return <div className="notification-button"><Button variant="ghost" iconOnly onClick={() => navigate(getWorkspaceRoutePath(currentFirmId, '/notifications'))} aria-label={`Notifications, ${unread} unread`} title="Notifications"><Bell size={17} strokeWidth={1.8} aria-hidden="true" /></Button><span className="notification-button__dot" aria-hidden="true" />{unread > 0 && <span className="notification-button__count" aria-hidden="true">{unread > 9 ? '9+' : unread}</span>}</div>
}
