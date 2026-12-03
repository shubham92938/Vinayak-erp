import { getFarmerSubsidyRate } from '../../../core/farmerSubsidy'

export function getCustomerFields() {
  return [
    { key: 'name', label: 'Customer Name' },
    { key: 'code', label: 'Code' },
    { key: 'address', label: 'Address' },
    { key: 'phone', label: 'Phone Number' },
    { key: 'customerType', label: 'Farmer Type' },
    { key: 'currentBalance', label: 'Outstanding Balance' },
    { key: 'status', label: 'Status' },
  ]
}

export function getCustomersCsvRows(customers) {
  return customers.map((customer) => ({
    name: customer.name,
    code: customer.code,
    address: customer.address,
    phone: customer.phone,
    customerType: customer.customerType,
    subsidyRate: `${getFarmerSubsidyRate(customer.customerType)}%`,
    currentBalance: customer.currentBalance ?? customer.openingBalance ?? 0,
    status: customer.status,
  }))
}
