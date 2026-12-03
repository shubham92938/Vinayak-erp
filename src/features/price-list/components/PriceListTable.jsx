import { RecordedTable } from '../../../components/recorded'
import { formatPrice } from '../../products/utils/productUtils'

export default function PriceListTable({ rows, filters, onFiltersChange, categories = [] }) {
  const columns = [
    { key: 'number', label: 'No.', width: '38px', align: 'center', render: (_row, index) => index + 1 },
    {
      key: 'image', label: 'Image', width: '50px', align: 'center',
      render: (row) => row.image ? <img className="recorded-product__image" src={row.image} alt="" /> : <span className="recorded-product__no-photo">◉</span>,
    },
    { key: 'name', label: 'Name', minWidth: '170px' },
    { key: 'code', label: 'Code', width: '72px' },
    { key: 'category', label: 'Categories', width: '95px' },
    { key: 'sellingPrice', label: 'Selling Price', width: '100px', align: 'right', render: (row) => formatPrice(row.sellingPrice) },
    { key: 'priceListPrice', label: 'Selected Price', width: '100px', align: 'right', render: (row) => row.priceListPrice === undefined ? '—' : formatPrice(row.priceListPrice) },
  ]

  return (
    <RecordedTable
      rows={rows}
      columns={columns}
      getRowId={(row) => row.id}
      initialPageSize={5}
      pageSizeOptions={[5, 10, 15, 25]}
      search={filters.search}
      onSearchChange={(search) => onFiltersChange((current) => ({ ...current, search }))}
      searchPlaceholder="Search"
      searchLabel="Search price list"
      filters={(
        <label>
          <span>Category:</span>
          <select value={filters.categoryId} onChange={(event) => onFiltersChange((current) => ({ ...current, categoryId: event.target.value }))} aria-label="Filter price list by category">
            <option value="all">—All Category—</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </label>
      )}
      filterRow={(row) => filters.categoryId === 'all' || row.categoryId === filters.categoryId}
      emptyMessage="No prices found."
      ariaLabel="Price list"
      minWidth={710}
    />
  )
}
