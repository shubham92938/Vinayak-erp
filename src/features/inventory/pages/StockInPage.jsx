import { useCallback, useState } from 'react'
import { ShieldCheck, TrendingUp } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { getWorkspaceRoutePath } from '../../../config/navigation'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { hasModulePermission } from '../../../core/accessControl'
import useFirmQuery from '../../../hooks/useFirmQuery'
import useFirmResource from '../../../hooks/useFirmResource'
import { loadResource } from '../../../core/firmResources'
import { createStockIn, listStockMovementsRemote } from '../services/inventoryService'
import StockForm from '../components/StockForm'
import '../styles/inventory.css'

export default function StockInPage() {
  const navigate = useNavigate()
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const canEditInventory = hasModulePermission(currentUser, 'Inventory', 'create') || hasModulePermission(currentUser, 'Inventory', 'edit')
  const [isFormOpen, setIsFormOpen] = useState(false)
  const { items: products } = useFirmResource('products')
  const fetchMovements = useCallback((firmId) => listStockMovementsRemote(firmId, { type: 'stock_in' }), [])
  const { data: movements = [], refresh } = useFirmQuery(fetchMovements, [], { initialData: [] })

  const save = async (data) => {
    if (!currentFirmId) throw new Error('Select a firm before recording stock')
    await createStockIn(currentFirmId, data)
    await Promise.all([refresh(), loadResource('products', { force: true })])
  }

  return (
    <div className="inventory-page">
      <header className="inventory-header"><div className="inventory-header__top"><div className="inventory-header__text"><p className="inventory-header__eyebrow"><span aria-hidden="true">#</span> Stock In</p><h1 className="inventory-header__title">Stock In</h1><p className="inventory-header__description">Record physical stock arrivals — Purchases, Re-stocking.</p></div><div className="inventory-header__actions"><ButtonBack onClick={() => navigate(getWorkspaceRoutePath(currentFirmId, '/inventory'))} />{canEditInventory && <button type="button" className="recorded-primary-button" onClick={() => setIsFormOpen(true)}><ShieldCheck size={14} /> Record Stock In</button>}</div></div><div className="inventory-kpi-grid"><KpiCard label="Products" value={products.length} /><KpiCard label="Current Stock" value={products.reduce((sum, product) => sum + Number(product.quantity ?? 0), 0)} icon={TrendingUp} /><KpiCard label="Stock History" value={movements.length} icon={ShieldCheck} /></div></header>
      {isFormOpen && <StockForm mode="stock-in" onClose={() => setIsFormOpen(false)} onSubmit={save} />}
    </div>
  )
}

function ButtonBack({ onClick }) { return <button type="button" className="recorded-secondary-button" onClick={onClick}>Back to Inventory</button> }
function KpiCard({ label, value, icon: Icon }) { return <div className="inventory-kpi-card"><div className="inventory-kpi-card__top"><span className="inventory-kpi-card__label">{label}</span>{Icon && <Icon className="inventory-kpi-card__icon" />}</div><span className="inventory-kpi-card__value">{value}</span></div> }
