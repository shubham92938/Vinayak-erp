import { useEffect, useState } from 'react'
import { ArrowLeft, Building2, CheckCircle2, Edit3, FileText, MapPin, Phone, Mail } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { Badge, Button, Card, CardBody, useToast } from '../components/ui'
import { getFirmById } from '../core/firmStore'
import { getFirm } from '../core/firmService'
import { canEditFirm } from '../core/accessControl'
import { useAuth, useFirmContext } from '../context/hooks'
import FirmForm from './FirmForm'
import './FirmProfilePage.css'

function Detail({ label, value, icon: Icon }) {
  return (
    <div className="firm-profile__detail">
      <dt>{Icon && <Icon size={14} aria-hidden="true" />}{label}</dt>
      <dd>{value || '—'}</dd>
    </div>
  )
}

export default function FirmProfilePage() {
  const navigate = useNavigate()
  const { firmId } = useParams()
  const { currentUser } = useAuth()
  const { currentFirm, updateFirm } = useFirmContext()
  const toast = useToast()
  const [showEdit, setShowEdit] = useState(false)
  const [detailFirm, setDetailFirm] = useState(null)
  const localFirm = getFirmById(firmId)
  const firm = detailFirm ?? (currentFirm?.id === firmId ? currentFirm : localFirm)
  const canEdit = Boolean(firm && canEditFirm(currentUser, firmId))

  useEffect(() => {
    if (!currentFirm || currentFirm.id !== firmId) return undefined
    let isMounted = true
    getFirm(firmId)
      .then((loaded) => {
        if (isMounted) setDetailFirm(loaded)
      })
      .catch(() => {
        // The summary is still usable when the detail request is unavailable.
      })
    return () => {
      isMounted = false
    }
  }, [currentFirm, firmId])

  if (!firm) return null

  const handleSave = async (firmData) => {
    const updated = await updateFirm(firmId, firmData)
    setDetailFirm(updated)
    toast.success('Firm details updated')
  }

  return (
    <div className="firm-profile-page">
      <header className="firm-profile__header">
        <div>
          <button type="button" className="firm-profile__back" onClick={() => navigate('/home')}>
            <ArrowLeft size={15} aria-hidden="true" /> Back to My Firms
          </button>
          <p className="firm-profile__eyebrow"><Building2 size={14} aria-hidden="true" /> My Firm</p>
          <div className="firm-profile__title-row">
            <div className="firm-profile__title-icon" aria-hidden="true">{firm.initials}</div>
            <div>
              <h1>{firm.name}</h1>
              <p>{firm.firmId ?? firm.id} · {firm.businessType ?? firm.entity}</p>
            </div>
          </div>
        </div>
        {canEdit && (
          <Button leadingIcon={<Edit3 size={15} />} onClick={() => setShowEdit(true)}>Edit Firm Details</Button>
        )}
      </header>

      <Card className="firm-profile__card">
        <CardBody>
          <div className="firm-profile__card-heading">
            <div>
              <h2>Firm information</h2>
              <p>Centralized details for this firm and its workspace.</p>
            </div>
            <Badge variant={firm.status === 'active' ? 'success' : 'warning'} dot>
              {firm.status === 'active' ? 'Active' : 'Inactive'}
            </Badge>
          </div>
          <dl className="firm-profile__grid">
            <Detail label="Firm Name" value={firm.name} />
            <Detail label="Firm ID" value={firm.firmId ?? firm.id} />
            <Detail label="Business Type" value={firm.businessType ?? firm.entity} />
            <Detail label="Contact Person" value={firm.contactPerson} />
            <Detail label="Phone" value={firm.phone} icon={Phone} />
            <Detail label="Email" value={firm.email} icon={Mail} />
            <Detail label="Address" value={firm.address} icon={MapPin} />
            <Detail label="City" value={firm.city ?? firm.location} />
            <Detail label="State" value={firm.state} />
            <Detail label="PIN Code" value={firm.pinCode} />
            <Detail label="GST Number" value={firm.gstNumber ?? firm.gst} icon={FileText} />
            <Detail label="PAN Number" value={firm.panNumber ?? firm.pan} icon={FileText} />
            <Detail label="Firm Status" value={firm.status === 'active' ? 'Active' : 'Inactive'} icon={CheckCircle2} />
          </dl>
        </CardBody>
      </Card>

      {showEdit && (
        <FirmForm
          mode="edit"
          firm={firm}
          onClose={() => setShowEdit(false)}
          onSubmit={handleSave}
        />
      )}
    </div>
  )
}
