import { FileDown, FileSpreadsheet, RefreshCw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { hasExportPermission } from '../../../core/accessControl'
import { downloadCsv, errorMessage } from '../../../core/api/firmApi'
import useFirmResource from '../../../hooks/useFirmResource'
import { buildPriceListRows } from '../services/priceListService'
import PriceListTable from '../components/PriceListTable'
import '../../products/styles/products.css'
import '../styles/price-list.css'

export default function PriceListPage() {
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const canExport = hasExportPermission(currentUser)
  const products = useFirmResource('products')
  const categories = useFirmResource('categories')
  const priceLists = useFirmResource('priceLists')
  const [filters, setFilters] = useState({ categoryId: 'all', search: '', priceListId: '' })
  const selectedPriceList = priceLists.items.find((list) => list.id === filters.priceListId)
  const rows = useMemo(
    () => buildPriceListRows(products.items, categories.items, selectedPriceList),
    [categories.items, products.items, selectedPriceList],
  )

  const exportCsv = async () => {
    if (!canExport || !currentFirmId) return
    try {
      await downloadCsv(currentFirmId, 'exports/products.csv', {}, 'price-list.csv')
    } catch (cause) {
      // The page has no toast provider dependency for this export action; use a
      // non-blocking console message while the table remains usable.
      console.error(errorMessage(cause, 'Unable to export price list'))
    }
  }

  const refresh = () => Promise.all([products.refresh(), categories.refresh(), priceLists.refresh()])

  return (
    <div className="price-list-page">
      <header className="recorded-page-header">
        <h1>Price List</h1>
        <div className="recorded-page-header__actions">
          <select value={filters.priceListId} onChange={(event) => setFilters((current) => ({ ...current, priceListId: event.target.value }))} aria-label="Select price list">
            <option value="">Current selling prices</option>
            {priceLists.items.map((list) => <option key={list.id} value={list.id}>{list.name}</option>)}
          </select>
          <button type="button" className="recorded-icon-button" onClick={exportCsv} disabled={!canExport} title="Export CSV" aria-label="Export CSV"><FileDown size={14} /></button>
          <button type="button" className="recorded-icon-button" onClick={exportCsv} disabled={!canExport} title="Export spreadsheet" aria-label="Export spreadsheet"><FileSpreadsheet size={14} /></button>
          <button type="button" className="recorded-icon-button" onClick={refresh} title="Refresh price list" aria-label="Refresh price list"><RefreshCw size={14} /></button>
        </div>
      </header>
      <PriceListTable rows={rows} filters={filters} onFiltersChange={setFilters} categories={categories.items} />
    </div>
  )
}
