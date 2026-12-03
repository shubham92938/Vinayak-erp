import { Badge, Card, CardBody } from '../../../components/ui'
import { formatDate, formatMoney } from '../utils/customerUtils'
import { getFarmerSubsidyRate } from '../../../core/farmerSubsidy'

const DetailRow = ({ label, value, mono }) => (
  <div className="customers-detail-row">
    <span className="customers-detail-label">{label}</span>
    <span className={`customers-detail-value ${mono ? 'mono' : ''}`}>{value || '—'}</span>
  </div>
)

export default function CustomerDetailsCard({ customer, children }) {
  const currentBalance = customer.currentBalance ?? customer.openingBalance ?? 0
  const subsidyRate = getFarmerSubsidyRate(customer.customerType)

  return (
    <Card className="customers-detail-card">
      <CardBody>
        <div className="customers-detail-head">
          <div className="customers-detail-head-text">
            <p className="customers-detail-title">{customer.name}</p>
            <p className="customers-detail-code">{customer.phone || 'No phone number'}</p>
          </div>
          <Badge variant={String(customer.status).toLowerCase() === 'active' ? 'success' : 'neutral'} size="sm">
            {customer.status}
          </Badge>
        </div>

        <div className="customers-detail-grid">
          <DetailRow label="Farmer Type" value={<Badge variant="info" size="sm">{customer.customerType}</Badge>} />
          <DetailRow label="Subsidy Rate" value={`${subsidyRate}%`} />
          <DetailRow label="Phone Number" value={customer.phone} mono />
          <DetailRow label="Land Area" value={customer.landAreaHectares === '' || customer.landAreaHectares == null ? '—' : `${customer.landAreaHectares} hectares`} />
          <DetailRow label="Outstanding Balance" value={formatMoney(currentBalance)} mono />
          <DetailRow label="Created" value={formatDate(customer.createdAt)} />
        </div>

        <div className="customers-detail-address">
          <DetailRow label="Address" value={customer.address} />
        </div>

        {children && <div className="customers-detail-extra">{children}</div>}
      </CardBody>
    </Card>
  )
}
