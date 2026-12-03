import {
  getCustomerById,
  createCustomer,
  saveCustomer,
  deleteCustomer,
} from '../../../core/store'
import { getFarmerSubsidyRate } from '../../../core/farmerSubsidy'
export { getCustomerById, createCustomer, saveCustomer, deleteCustomer }

export function getCustomerFields() {
  return [
    { key: 'name', label: 'Customer Name' },
    { key: 'address', label: 'Address' },
    { key: 'phone', label: 'Phone Number' },
    { key: 'customerType', label: 'Farmer Type' },
    { key: 'landAreaHectares', label: 'Land Area (Hectares)' },
    { key: 'subsidyRate', label: 'Subsidy Rate' },
    { key: 'currentBalance', label: 'Outstanding Balance' },
    { key: 'status', label: 'Status' },
  ]
}

export function getCustomersCsvRows(customers) {
  return customers.map((customer) => ({
    name: customer.name,
    address: customer.address,
    phone: customer.phone,
    customerType: customer.customerType,
    landAreaHectares: customer.landAreaHectares,
    subsidyRate: `${getFarmerSubsidyRate(customer.customerType)}%`,
    currentBalance: customer.currentBalance ?? customer.openingBalance ?? 0,
    status: customer.status,
  }))
}
