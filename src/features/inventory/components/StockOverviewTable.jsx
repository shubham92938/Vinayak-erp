import { useMemo } from 'react'
import { DataTable } from '../../../components/data-table'
import { Select } from '../../../components/ui'
import useFirmResource from '../../../hooks/useFirmResource'

export default function StockOverviewTable({ filters, onFiltersChange, products = [] }) {
  const { items: categories } = useFirmResource('categories')
  const categoriesById = useMemo(() => Object.fromEntries(categories.map((category) => [category.id, category])), [categories])
  const categoryOptions = useMemo(() => [...new Map(products.map((product) => [product.categoryId, categoriesById[product.categoryId]?.name ?? product.categoryId]).filter(([id]) => id).map(([id, name]) => [id, { value: id, label: name }])).values()], [categoriesById, products])
  const columns = [
    { id: 'name', header: 'Product', accessor: 'name', minWidth: '200px' },
    { id: 'code', header: 'Code', accessor: 'code', width: '100px' },
    { id: 'category', header: 'Category', accessor: 'categoryId', width: '140px', cell: (row) => categoriesById[row.categoryId]?.name ?? row.categoryId ?? '—' },
    { id: 'quantity', header: 'Available Quantity', accessor: 'availableQuantity', width: '130px', align: 'right' },
    { id: 'minStock', header: 'Minimum Stock', accessor: 'minStock', width: '110px', align: 'right' },
    { id: 'unit', header: 'Unit', accessor: 'unit', width: '80px' },
    { id: 'status', header: 'Stock Status', accessor: 'stockStatus', width: '110px', cell: (row) => <span className={`inventory-status inventory-status--${row.stockStatus.toLowerCase().replace(/\s+/g, '-')}`}>{row.stockStatus}</span> },
  ]
  return <DataTable data={products} columns={columns} getRowId={(row) => row.id} ariaLabel="Stock overview" filtersActive={Boolean(filters.product || filters.category || filters.stockStatus !== 'all')} filter={(row) => (filters.product ? row.name.toLowerCase().includes(String(filters.product).toLowerCase()) || row.code?.toLowerCase().includes(String(filters.product).toLowerCase()) : true) && (filters.category ? row.categoryId === filters.category : true) && (filters.stockStatus === 'all' || row.stockStatus === filters.stockStatus)} filters={<div className="inventory-filters"><Select label="Product" options={[{ value: '', label: 'All products' }, ...products.map((product) => ({ value: product.code, label: `${product.name} (${product.code})` }))]} value={filters.product ?? ''} onChange={(event) => onFiltersChange({ product: event.target.value })} aria-label="Filter by product" /><Select label="Category" options={[{ value: '', label: 'All categories' }, ...categoryOptions]} value={filters.category ?? ''} onChange={(event) => onFiltersChange({ category: event.target.value })} aria-label="Filter by category" /><Select label="Stock Status" options={[{ value: 'all', label: 'All statuses' }, { value: 'In Stock', label: 'In Stock' }, { value: 'Low Stock', label: 'Low Stock' }, { value: 'Out of Stock', label: 'Out of Stock' }, { value: 'Untracked', label: 'Untracked' }]} value={filters.stockStatus ?? 'all'} onChange={(event) => onFiltersChange({ stockStatus: event.target.value })} aria-label="Filter by stock status" /></div>} selectable={false} />
}
