import { useMemo, useState } from 'react'
import { Button, Modal, Select, useToast } from '../ui'
import { FormActions, FormField, FormGrid, FormInput, FormTextarea } from '../forms'
import { errorMessage } from '../../core/api/firmApi'
import useFirmResource from '../../hooks/useFirmResource'

const PAYMENT_MODES = ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Card']

export default function RecordPaymentModal({
  open,
  onClose,
  onSubmit,
  due = 0,
  direction = 'in',
}) {
  const toast = useToast()
  const { items: accounts, loading: accountsLoading } = useFirmResource('accounts')
  const [form, setForm] = useState(() => ({
    accountId: '',
    amount: '',
    paymentDate: new Date().toISOString().slice(0, 10),
    mode: 'Cash',
    notes: '',
  }))
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  const activeAccounts = useMemo(
    () => accounts.filter((account) => String(account.status).toLowerCase() === 'active'),
    [accounts],
  )

  const selectedAccount = activeAccounts.find((account) => account.id === form.accountId)
  const amount = Number(form.amount)
  const accountBalance = Number(selectedAccount?.currentBalance ?? selectedAccount?.balance ?? 0)

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (!form.accountId) {
      setError('Select an active account.')
      return
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter an amount greater than zero.')
      return
    }
    if (amount > Number(due)) {
      setError('The amount cannot exceed the due amount.')
      return
    }
    if (direction === 'out' && amount > accountBalance) {
      setError('The selected account does not have enough balance.')
      return
    }

    setPending(true)
    try {
      await onSubmit({ ...form, amount })
      toast.success('Payment recorded.')
      setForm({
        accountId: '',
        amount: '',
        paymentDate: new Date().toISOString().slice(0, 10),
        mode: 'Cash',
        notes: '',
      })
      onClose()
    } catch (cause) {
      setError(errorMessage(cause, 'Unable to record the payment.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => !pending && onClose()}
      title={direction === 'out' ? 'Record Payment Out' : 'Record Payment In'}
      size="md"
    >
      <form onSubmit={submit} noValidate>
        {error && <p className="form-error" role="alert">{error}</p>}
        <FormGrid>
          <FormField label="Account" required>
            <Select
              value={form.accountId}
              onChange={(event) => update('accountId', event.target.value)}
              disabled={accountsLoading || pending}
              options={[
                { value: '', label: accountsLoading ? 'Loading accounts…' : 'Select account' },
                ...activeAccounts.map((account) => ({
                  value: account.id,
                  label: `${account.name} (${Number(account.currentBalance ?? account.balance ?? 0).toFixed(2)})`,
                })),
              ]}
            />
          </FormField>
          <FormField label={`Amount (due ${Number(due).toFixed(2)})`} required>
            <FormInput
              type="number"
              min="0.01"
              max={due}
              step="0.01"
              value={form.amount}
              onChange={(event) => update('amount', event.target.value)}
              disabled={pending}
            />
          </FormField>
          <FormField label="Payment Date" required>
            <FormInput
              type="date"
              value={form.paymentDate}
              onChange={(event) => update('paymentDate', event.target.value)}
              disabled={pending}
            />
          </FormField>
          <FormField label="Mode" required>
            <Select
              value={form.mode}
              onChange={(event) => update('mode', event.target.value)}
              disabled={pending}
              options={PAYMENT_MODES.map((mode) => ({ value: mode, label: mode }))}
            />
          </FormField>
        </FormGrid>
        <FormField label="Notes">
          <FormTextarea
            rows={3}
            value={form.notes}
            onChange={(event) => update('notes', event.target.value)}
            disabled={pending}
          />
        </FormField>
        <FormActions>
          <Button type="button" variant="secondary" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={pending || accountsLoading}>
            {pending ? 'Saving…' : 'Record Payment'}
          </Button>
        </FormActions>
      </form>
    </Modal>
  )
}
