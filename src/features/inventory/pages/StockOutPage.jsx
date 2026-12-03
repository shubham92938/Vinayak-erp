import { useCallback, useState } from 'react'
import { ShieldCheck, TrendingDown } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { getWorkspaceRoutePath } from '../../../config/navigation'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { hasModulePermission } from '../../../core/accessControl'
import useFirmQuery from '../../../hooks/useFirmQuery'
import useFirmResource from '../../../hooks/useFirmResource'
import { loadResource } from '../../../core/firmResources'
import { createStockOut, listStockMovementsRemote } from '../services/inventoryService'
import StockForm from '../components/StockForm'
import '../styles/inventory.css'

export default function StockOutPage() {
  const navigate = useNavigate()
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const canEditInventory = hasModulePermission(currentUser, 'Inventory', 'create') || hasModulePermission(currentUser, 'Inventory', 'edit')
  const [isFormOpen, setIsFormOpen] = useState(false)
  const { items: products } = useFirmResource('products')
  const fetchMovements = useCallback((firmId) => listStockMovementsRemote(firmId, { type: 'stock_out' }), [])
  const { data: movements = [], refresh } = useFirmQuery(fetchMovements, [], { initialData: [] })

  const save = async (data) => {
    if (!currentFirmId) throw new Error('Select a firm before recording stock')
    await createStockOut(currentFirmId, data)
    await Promise.all([refresh(), loadResource('products', { force: true })])
  }
  const lowStock = products.filter((product) => product.stockTracking !== false && Number(product.quantity ?? 0) <= Number(product.minStock ?? 0)).length

  return <div className="inventory-page"><header className="inventory-header"><div className="inventory-header__top"><div className="inventory-header__text"><p className="inventory-header__eyebrow"><span aria-hidden="true">#</span> Stock Out</p><h1 className="inventory-header__title">Stock Out</h1><p className="inventory-header__description">Record stock deductions. The server prevents negative inventory.</p></div><div className="inventory-header__actions"><button type="button" className="recorded-secondary-button" onClick={() => navigate(getWorkspaceRoutePath(currentFirmId, '/inventory'))}>Back to Inventory</button>{canEditInventory && <button type="button" className="recorded-primary-button" onClick={() => setIsFormOpen(true)}><TrendingDown size={14} /> Record Stock Out</button>}</div></div><div className="inventory-kpi-grid"><KpiCard label="Products" value={products.length} /><KpiCard label="Products Below Min Stock" value={lowStock} icon={ShieldCheck} /><KpiCard label="Stock Out Movements" value={movements.length} icon={TrendingDown} /></div></header>{isFormOpen && <StockForm mode="stock-out" onClose={() => setIsFormOpen(false)} onSubmit={save} />}</div>
}
function KpiCard({ label, value, icon: Icon }) { return <div className="inventory-kpi-card"><div className="inventory-kpi-card__top"><span className="inventory-kpi-card__label">{label}</span>{Icon && <Icon className="inventory-kpi-card__icon" />}</div><span className="inventory-kpi-card__value">{value}</span></div> }
