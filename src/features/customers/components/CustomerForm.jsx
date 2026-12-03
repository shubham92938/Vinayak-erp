import { useId, useState } from 'react'
import { Button, Modal, useToast } from '../../../components/ui'
import { FormActions, FormField, FormGrid, FormInput, FormSelect, FormTextarea } from '../../../components/forms'
import { createCustomer as createLocalCustomer, saveCustomer as saveLocalCustomer } from '../../../core/store'
import {
  BIG_FARMER_MIN_HECTARES,
  FARMER_TYPES,
  getFarmerSubsidyRate,
  getSuggestedFarmerType,
  normalizeFarmerType,
  normalizeLandArea,
} from '../../../core/farmerSubsidy'
import { createCustomerRemote, updateCustomerRemote } from '../services/customerApiService'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { canAccessRecord, enforceCreateFirmId } from '../../../core/accessControl'
import '../styles/customers.css'

const PHONE_PATTERN = /^\+?[0-9][0-9\s()+-]{8,}$/

const initialForm = (customer) => ({
  name: customer?.name ?? '',
  address: customer?.address ?? '',
  phone: customer?.phone ?? '',
  customerType: normalizeFarmerType(customer?.customerType ?? customer?.farmerType),
  landAreaHectares: customer?.landAreaHectares ?? '',
})

export default function CustomerForm({ customer, onClose, onSave }) {
  const toast = useToast()
  const formId = useId()
  const { currentUser } = useAuth()
  const { currentFirmId } = useFirmContext()
  const isEditing = Boolean(customer && customer.id)
  const [form, setForm] = useState(() => initialForm(customer))
  const [errors, setErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  const updateField = (field) => (event) => {
    const value = event.target.value
    setForm((current) => {
      if (field !== 'landAreaHectares') return { ...current, [field]: value }
      const suggestion = getSuggestedFarmerType(value)
      return { ...current, landAreaHectares: value, ...(suggestion ? { customerType: suggestion } : {}) }
    })
  }

  const validate = () => {
    const nextErrors = {}
    if (!form.name.trim()) nextErrors.name = 'Customer name is required'
    else if (form.name.trim().length > 160) nextErrors.name = 'Name must be 160 characters or less'

    if (!form.address.trim()) nextErrors.address = 'Address is required'
    else if (form.address.trim().length > 500) nextErrors.address = 'Address must be 500 characters or less'

    if (!form.phone.trim()) nextErrors.phone = 'Phone number is required'
    else if (!PHONE_PATTERN.test(form.phone.trim())) nextErrors.phone = 'Enter a valid phone number'

    if (!FARMER_TYPES.includes(form.customerType)) nextErrors.customerType = 'Select a farmer type'

    if (form.landAreaHectares !== '' && (Number(form.landAreaHectares) < 0 || !Number.isFinite(Number(form.landAreaHectares)))) {
      nextErrors.landAreaHectares = 'Land area cannot be negative'
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isSubmitting) return

    if (!validate()) {
      toast.error('Please complete the required fields')
      return
    }

    setIsSubmitting(true)
    const customerData = {
      name: form.name.trim(),
      address: form.address.trim(),
      phone: form.phone.trim(),
      customerType: normalizeFarmerType(form.customerType),
      type: normalizeFarmerType(form.customerType),
      landAreaHectares: normalizeLandArea(form.landAreaHectares),
      firmId: customer?.firmId ?? currentFirmId ?? currentUser?.firmId ?? undefined,
    }

    try {
      const firmId = isEditing
        ? customer?.firmId ?? currentFirmId
        : enforceCreateFirmId(currentUser, customerData.firmId, 'Customers')
      if (!firmId || !canAccessRecord(currentUser, { firmId }, 'Customers', isEditing ? 'edit' : 'create')) {
        throw new Error('You do not have permission to save this customer')
      }

      let saved
      if (currentFirmId) {
        saved = isEditing
          ? await updateCustomerRemote(currentFirmId, customer.id, customerData, customer)
          : await createCustomerRemote(currentFirmId, customerData)
      } else {
        saved = isEditing
          ? saveLocalCustomer(customer.id, { ...customerData, firmId })
          : createLocalCustomer({ ...customerData, firmId })
      }

      if (!saved) throw new Error('Could not save customer')
      onSave?.(saved)
      onClose()
      toast.success(isEditing ? 'Customer updated' : 'Customer created')
    } catch (error) {
      toast.error(error?.message ?? 'Could not save customer')
    } finally {
      setIsSubmitting(false)
    }
  }

  const farmerOptions = FARMER_TYPES.map((value) => ({ value, label: `${value} · ${getFarmerSubsidyRate(value)}% subsidy` }))

  return (
    <Modal
      open
      onClose={onClose}
      title={isEditing ? `Edit ${customer.name}` : 'Add farmer customer'}
      description={BIG_FARMER_MIN_HECTARES === null
        ? 'Only the required farmer details are collected. Set the hectare threshold in deployment configuration to enable automatic suggestions; you can always choose the type manually.'
        : `Only the required farmer details are collected. Land area suggests a type at ${BIG_FARMER_MIN_HECTARES} hectares; you can change it.`}
      size="md"
      footer={(
        <FormActions>
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
          <Button type="submit" form={formId} variant="primary" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : isEditing ? 'Save customer' : 'Create customer'}
          </Button>
        </FormActions>
      )}
    >
      <form id={formId} className="customers-form" onSubmit={handleSubmit} noValidate>
        {Object.keys(errors).length > 0 && (
          <div className="customers-form-error" role="alert">{Object.values(errors)[0]}</div>
        )}

        <FormGrid>
          <FormField label="Customer name" error={errors.name} required>
            <FormInput value={form.name} onChange={updateField('name')} placeholder="Farmer name" autoFocus />
          </FormField>
          <FormField label="Phone number" error={errors.phone} required>
            <FormInput type="tel" value={form.phone} onChange={updateField('phone')} placeholder="+91 98765 43210" />
          </FormField>
          <FormField
            label="Farmer type"
            error={errors.customerType}
            required
            hint="This controls the default subsidy rate on sales."
          >
            <FormSelect value={form.customerType} onChange={updateField('customerType')} options={farmerOptions} />
          </FormField>
          <FormField
            label="Land area (hectares)"
            error={errors.landAreaHectares}
            hint={BIG_FARMER_MIN_HECTARES === null
              ? 'Stored for future subsidy rules; no automatic type suggestion is configured yet.'
              : `Optional rule input. ${BIG_FARMER_MIN_HECTARES} hectares or more suggests Big Farmer.`}
          >
            <FormInput type="number" min="0" step="0.01" value={form.landAreaHectares} onChange={updateField('landAreaHectares')} placeholder="e.g. 2.5" />
          </FormField>
        </FormGrid>

        <FormGrid columns={1}>
          <FormField label="Address" error={errors.address} required>
            <FormTextarea value={form.address} onChange={updateField('address')} placeholder="Village, street, and house address" rows={3} />
          </FormField>
        </FormGrid>
      </form>
    </Modal>
  )
}
