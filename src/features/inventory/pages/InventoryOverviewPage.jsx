import { useMemo, useState } from 'react'
import { ShieldCheck, TrendingUp } from 'lucide-react'
import { Card, CardBody } from '../../../components/ui'
import { getStockStatus } from '../../products/utils/productUtils'
import { errorMessage } from '../../../core/api/firmApi'
import useFirmResource from '../../../hooks/useFirmResource'
import { getStockTable } from '../services/inventoryService'
import StockOverviewTable from '../components/StockOverviewTable'
import '../styles/inventory.css'

export default function InventoryOverviewPage() {
  const { items: products, loading, error } = useFirmResource('products')
  const [filters, setFilters] = useState({ product: '', category: '', stockStatus: 'all', firmId: 'all', showFirmFilter: false })
  const rows = useMemo(() => getStockTable(products), [products])
  const inStockCount = products.filter((product) => getStockStatus(product) === 'in-stock').length
  const lowStockCount = products.filter((product) => getStockStatus(product) === 'low-stock').length
  const outOfStockCount = products.filter((product) => getStockStatus(product) === 'out-of-stock').length
  const kpis = [
    { label: 'Total Products', value: products.length, icon: ShieldCheck },
    { label: 'Total Stock Quantity', value: products.reduce((sum, product) => sum + Number(product.quantity ?? 0), 0) },
    { label: 'Low Stock Products', value: lowStockCount, icon: TrendingUp },
    { label: 'Out of Stock Products', value: outOfStockCount, icon: ShieldCheck },
    { label: 'In Stock Products', value: inStockCount },
  ]
  return <div className="inventory-page"><header className="inventory-header"><div className="inventory-header__top"><div className="inventory-header__text"><p className="inventory-header__eyebrow"><span aria-hidden="true">#</span> Inventory</p><h1 className="inventory-header__title">Inventory Overview</h1><p className="inventory-header__description">Track stock levels, minimums and valuation for the selected firm.</p></div></div></header>{error && <p className="inventory-load-error" role="alert">Could not load inventory: {errorMessage(error)}</p>}{loading && <p className="inventory-loading" role="status">Loading inventory…</p>}<div className="inventory-kpi-grid">{kpis.map((item) => <div key={item.label} className="inventory-kpi-card"><div className="inventory-kpi-card__top"><span className="inventory-kpi-card__label">{item.label}</span>{item.icon && <item.icon className="inventory-kpi-card__icon" />}</div><span className="inventory-kpi-card__value">{item.value}</span></div>)}</div><Card className="inventory-card"><CardBody><StockOverviewTable filters={filters} onFiltersChange={(patch) => setFilters((current) => ({ ...current, ...patch }))} products={rows} /></CardBody></Card></div>
}
