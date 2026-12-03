import { useMemo } from 'react'
import { DataTable } from '../../../components/data-table'
import { ActionMenu, Badge, Button, Select } from '../../../components/ui'
import { DateRangeFilter } from '../../../components/filters'
import { getInitials, formatMoney } from '../utils/customerUtils'
import { CUSTOMER_TYPES, CUSTOMER_STATUSES } from '../utils/customerUtils'
import { getFarmerSubsidyRate } from '../../../core/farmerSubsidy'
import { downloadCsv } from '../../../utils/csv'
import { getCustomerFields, getCustomersCsvRows } from '../services/customerService'

const STATUS_BADGE_VARIANTS = { Active: 'success', Inactive: 'neutral' }

export default function CustomerTable({
  customers,
  filters,
  onFiltersChange,
  onClearFilters,
  onRowView,
  onRowEdit,
  onRowDelete,
  onRowDeactivate,
  onRowActivate,
  canEdit = true,
  canDelete = true,
  canExport = true,
}) {
  const columns = useMemo(
    () => [
      {
        id: 'initials',
        header: 'Customer',
        sortable: false,
        width: '74px',
        cell: (customer) => (
          <div className="customers-initials" aria-hidden="true">
            {getInitials(customer.name)}
          </div>
        ),
      },
      { id: 'name', header: 'Name', accessor: 'name', minWidth: '180px' },
      {
        id: 'customerType',
        header: 'Farmer Type',
        accessor: 'customerType',
        width: '145px',
        cell: (customer) => <Badge variant="info" size="sm">{customer.customerType}</Badge>,
      },
      { id: 'phone', header: 'Phone', accessor: 'phone', width: '135px' },
      { id: 'address', header: 'Address', accessor: 'address', minWidth: '220px' },
      {
        id: 'landAreaHectares',
        header: 'Land (ha)',
        accessor: 'landAreaHectares',
        width: '90px',
        align: 'right',
        cell: (customer) => customer.landAreaHectares === '' || customer.landAreaHectares == null ? '—' : customer.landAreaHectares,
      },
      {
        id: 'subsidyRate',
        header: 'Subsidy',
        accessor: (customer) => getFarmerSubsidyRate(customer.customerType),
        width: '90px',
        align: 'right',
        cell: (customer) => `${getFarmerSubsidyRate(customer.customerType)}%`,
      },
      {
        id: 'balance',
        header: 'Outstanding',
        accessor: (customer) => customer.currentBalance ?? customer.openingBalance ?? 0,
        width: '125px',
        align: 'right',
        cell: (customer) => <span className="customers-money">{formatMoney(customer.currentBalance ?? customer.openingBalance)}</span>,
      },
      {
        id: 'status',
        header: 'Status',
        accessor: 'status',
        width: '95px',
        cell: (customer) => <Badge variant={STATUS_BADGE_VARIANTS[customer.status] ?? 'neutral'} size="sm">{customer.status}</Badge>,
      },
      {
        id: 'actions',
        header: 'Actions',
        width: '70px',
        sortable: false,
        cell: (customer) => (
          <ActionMenu
            label="Customer actions"
            triggerLabel={`Actions for ${customer.name}`}
            items={[
              { label: 'View details', onSelect: () => onRowView(customer.id) },
              { label: 'Edit customer', disabled: !canEdit, onSelect: () => onRowEdit(customer.id) },
              {
                label: customer.status === 'Active' ? 'Deactivate' : 'Activate',
                disabled: !canEdit,
                onSelect: () => customer.status === 'Active' ? onRowDeactivate(customer.id) : onRowActivate(customer.id),
              },
              { label: 'Delete customer', danger: true, disabled: !canDelete, onSelect: () => onRowDelete(customer.id) },
            ]}
          />
        ),
      },
    ],
    [onRowView, onRowEdit, onRowDelete, onRowActivate, onRowDeactivate, canEdit, canDelete],
  )

  const isFiltered = Boolean(filters.query || filters.customerType !== 'all' || filters.status !== 'all' || filters.fromDate || filters.toDate)

  return (
    <div className="customers-table">
      <DataTable
        data={customers}
        columns={columns}
        getRowId={(customer) => customer.id}
        search={filters.query}
        onSearchChange={(query) => onFiltersChange({ query })}
        searchPlaceholder="Search name, address or phone..."
        searchLabel="Search customers"
        minWidth={1060}
        filtersActive={isFiltered}
        onClearFilters={onClearFilters}
        filter={(customer) =>
          (filters.customerType === 'all' || customer.customerType === filters.customerType) &&
          (filters.status === 'all' || customer.status === filters.status) &&
          (!filters.fromDate || String(customer.createdAt).slice(0, 10) >= filters.fromDate) &&
          (!filters.toDate || String(customer.createdAt).slice(0, 10) <= filters.toDate)
        }
        selectable
        initialPageSize={10}
        actions={(
          <Button
            variant="secondary"
            size="sm"
            onClick={() => downloadCsv({ filename: 'vinayak-customers.csv', columns: getCustomerFields().map((field) => ({ key: field.key, label: field.label })), rows: getCustomersCsvRows(customers) })}
            disabled={!canExport}
          >
            Export CSV
          </Button>
        )}
        filters={(
          <div className="customers-filters">
            <Select
              label="Farmer Type"
              options={CUSTOMER_TYPES}
              value={filters.customerType}
              onChange={(event) => onFiltersChange({ customerType: event.target.value })}
              aria-label="Filter by farmer type"
            />
            <Select
              label="Status"
              options={CUSTOMER_STATUSES}
              value={filters.status}
              onChange={(event) => onFiltersChange({ status: event.target.value })}
              aria-label="Filter by status"
            />
            <DateRangeFilter
              label="Date Added"
              value={{ preset: filters.fromDate || filters.toDate ? 'custom' : 'all', start: filters.fromDate, end: filters.toDate }}
              onChange={({ start, end }) => onFiltersChange({ fromDate: start ?? '', toDate: end ?? '' })}
            />
          </div>
        )}
      />
    </div>
  )
}
