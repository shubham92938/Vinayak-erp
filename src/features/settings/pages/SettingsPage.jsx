import { useCallback, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button, Card, CardBody, Select, useToast } from '../../../components/ui'
import { FormActions, FormField, FormGrid, FormInput, FormSection } from '../../../components/forms'
import { useAuth, useFirmContext } from '../../../context/hooks'
import { hasModulePermission } from '../../../core/accessControl'
import { errorMessage } from '../../../core/api/firmApi'
import { getFirm } from '../../../core/firmService'
import useFirmQuery from '../../../hooks/useFirmQuery'
import '../styles/settings.css'

const TABS = ['General', 'Firm', 'Financial', 'Inventory', 'Document', 'Profile']
const PATHS = { General: '/settings/general', Firm: '/settings/firm', Financial: '/settings/financial', Inventory: '/settings/inventory', Document: '/settings/document', Profile: '/profile' }

function sectionFromPath(pathname) {
  if (pathname === '/profile' || pathname.endsWith('/settings/account') || pathname.endsWith('/settings/profile')) return 'Profile'
  return Object.entries(PATHS).find(([, path]) => pathname.endsWith(path))?.[0] ?? 'General'
}

function sectionPath(name, pathname) {
  const prefix = pathname.match(/^\/firms\/[^/]+\/workspace/)?.[0]
  return prefix ? `${prefix}${PATHS[name]}` : PATHS[name]
}

export default function SettingsPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const section = useMemo(() => sectionFromPath(location.pathname), [location.pathname])
  const { currentFirmId, currentFirm } = useFirmContext()
  const fetchFirm = useCallback((firmId) => getFirm(firmId), [])
  const { data: firm = currentFirm, loading, error, setData } = useFirmQuery(fetchFirm, [], { initialData: currentFirm })
  return <div className="settings-page"><header className="settings-header"><div className="settings-header__text"><p className="settings-header__eyebrow"><span aria-hidden="true">#</span> Settings</p><h1 className="settings-header__title">{section === 'Profile' ? 'My Profile' : 'Settings'}</h1><p className="settings-header__description">{section === 'Profile' ? 'Manage your personal details and account security.' : 'Configure the selected firm without changing the existing workspace design.'}</p></div></header><div className="settings-section-tabs">{TABS.map((name) => <button key={name} type="button" className={['settings-section-tab', section === name && 'settings-section-tab--active'].filter(Boolean).join(' ')} onClick={() => navigate(sectionPath(name, location.pathname))}>{name}</button>)}</div>{section === 'Profile' ? <ProfileSection /> : <FirmConfiguration key={`${firm?.id ?? 'firm'}-${firm?.updatedAt ?? ''}`} section={section} firm={firm} firmId={currentFirmId} loading={loading} error={error} onSaved={setData} />}</div>
}

function FirmConfiguration({ section, firm, firmId, loading, error, onSaved }) {
  const toast = useToast()
  const { currentUser, patchFirm } = useFirmContextAndAuth()
  const canEdit = hasModulePermission(currentUser, 'Firms', 'edit')
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState(() => makeForm(firm))
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const updateNested = (group, key, value) => setForm((current) => ({ ...current, [group]: { ...current[group], [key]: value } }))
  const save = async (event) => {
    event.preventDefault()
    if (!canEdit || !firmId || saving) return
    setSaving(true)
    try {
      const payload = {
        name: form.name, legalName: form.legalName, phone: form.phone, email: form.email, address: form.address,
        city: form.city, state: form.state, pincode: form.pincode, gstin: form.gstin, financialYear: form.financialYear,
        settings: form.settings, numberingSettings: form.numberingSettings,
      }
      const updated = await patchFirm(firmId, payload)
      onSaved(updated)
      toast.success('Settings saved')
    } catch (cause) { toast.error(errorMessage(cause, 'Could not save settings')) } finally { setSaving(false) }
  }
  if (!firm && loading) return <p className="settings-loading">Loading firm settings…</p>
  if (!firm) return <p className="settings-error" role="alert">{errorMessage(error, 'Firm settings are unavailable.')}</p>
  return <Card className="settings-card"><CardBody><div className="settings-card__header"><div><h3 className="settings-card__title">{section} Settings</h3><p className="settings-card__subtitle">Server-backed settings for {firm.name}.</p></div></div><form className="settings-form" onSubmit={save} noValidate><FormSection title="Firm details"><FormGrid><FormField label="Business Name"><FormInput value={form.name} onChange={(event) => update('name', event.target.value)} readOnly={!canEdit} /></FormField><FormField label="Legal Name"><FormInput value={form.legalName} onChange={(event) => update('legalName', event.target.value)} readOnly={!canEdit} /></FormField><FormField label="Phone"><FormInput value={form.phone} onChange={(event) => update('phone', event.target.value)} readOnly={!canEdit} /></FormField><FormField label="Email"><FormInput type="email" value={form.email} onChange={(event) => update('email', event.target.value)} readOnly={!canEdit} /></FormField><FormField label="City"><FormInput value={form.city} onChange={(event) => update('city', event.target.value)} readOnly={!canEdit} /></FormField><FormField label="State"><FormInput value={form.state} onChange={(event) => update('state', event.target.value)} readOnly={!canEdit} /></FormField><FormField label="Pincode"><FormInput value={form.pincode} onChange={(event) => update('pincode', event.target.value)} readOnly={!canEdit} /></FormField><FormField label="GSTIN"><FormInput value={form.gstin} onChange={(event) => update('gstin', event.target.value)} readOnly={!canEdit} /></FormField></FormGrid><FormField label="Address"><FormInput value={form.address} onChange={(event) => update('address', event.target.value)} readOnly={!canEdit} /></FormField></FormSection><FormSection title="Configuration"><FormGrid><FormField label="Financial Year"><FormInput value={form.financialYear} onChange={(event) => update('financialYear', event.target.value)} readOnly={!canEdit} placeholder="2026-27" /></FormField><FormField label="Website"><FormInput value={form.settings.website} onChange={(event) => updateNested('settings', 'website', event.target.value)} readOnly={!canEdit} /></FormField><FormField label="Date Format"><Select value={form.settings.dateFormat} onChange={(event) => updateNested('settings', 'dateFormat', event.target.value)} options={[{ value: 'dd/MM/yyyy', label: 'dd/MM/yyyy' }, { value: 'MM/dd/yyyy', label: 'MM/dd/yyyy' }, { value: 'yyyy-MM-dd', label: 'yyyy-MM-dd' }]} disabled={!canEdit} /></FormField><FormField label="Timezone"><FormInput value={form.settings.timezone} onChange={(event) => updateNested('settings', 'timezone', event.target.value)} readOnly={!canEdit} /></FormField><FormField label="Currency"><FormInput value={form.settings.currency} onChange={(event) => updateNested('settings', 'currency', event.target.value)} readOnly={!canEdit} /></FormField><FormField label="Default Tax %"><FormInput type="number" value={form.settings.defaultTaxPct} onChange={(event) => updateNested('settings', 'defaultTaxPct', Number(event.target.value))} readOnly={!canEdit} /></FormField><FormField label="Default Min Stock"><FormInput type="number" value={form.settings.defaultMinStock} onChange={(event) => updateNested('settings', 'defaultMinStock', Number(event.target.value))} readOnly={!canEdit} /></FormField><FormField label="Invoice Footer"><FormInput value={form.settings.invoiceFooter} onChange={(event) => updateNested('settings', 'invoiceFooter', event.target.value)} readOnly={!canEdit} /></FormField></FormGrid></FormSection><FormSection title="Document numbering"><FormGrid>{Object.keys(form.numberingSettings).map((key) => <FormField key={key} label={key}><FormInput value={form.numberingSettings[key]} onChange={(event) => updateNested('numberingSettings', key, event.target.value)} readOnly={!canEdit} /></FormField>)}</FormGrid></FormSection><FormActions>{!canEdit && <span className="settings-readonly-note">You need Firms:edit permission to change these values.</span>}<Button type="submit" disabled={!canEdit || saving}>{saving ? 'Saving…' : 'Save Settings'}</Button></FormActions></form></CardBody></Card>
}

function makeForm(firm = {}) {
  const defaults = { website: '', dateFormat: 'dd/MM/yyyy', timezone: 'Asia/Kolkata', currency: 'INR', defaultTaxPct: 0, defaultMinStock: 0, invoiceFooter: '' }
  const numberingDefaults = { sale: 'INV', salesOrder: 'SO', purchase: 'PUR', purchaseOrder: 'PO', quotation: 'QUO', paymentIn: 'RCPT', paymentOut: 'PMT', expense: 'EXP', fundTransfer: 'TRF' }
  return { name: firm.name ?? '', legalName: firm.legalName ?? '', phone: firm.phone ?? '', email: firm.email ?? '', address: firm.address ?? '', city: firm.city ?? '', state: firm.state ?? '', pincode: firm.pincode ?? firm.pinCode ?? '', gstin: firm.gstin ?? firm.gstNumber ?? '', financialYear: firm.financialYear ?? '', settings: { ...defaults, ...(firm.settings ?? {}) }, numberingSettings: { ...numberingDefaults, ...(firm.numberingSettings ?? {}) } }
}

function ProfileSection() {
  const toast = useToast()
  const { currentUser, updateProfile, updatePassword } = useAuth()
  const [form, setForm] = useState({ name: currentUser?.name ?? '', email: currentUser?.email ?? '' })
  const [password, setPassword] = useState({ currentPassword: '', newPassword: '', confirm: '' })
  const [saving, setSaving] = useState(false)
  const saveProfile = async (event) => { event.preventDefault(); if (saving) return; setSaving(true); try { await updateProfile({ name: form.name.trim(), email: form.email.trim().toLowerCase() }); toast.success('Profile saved') } catch (cause) { toast.error(errorMessage(cause, 'Could not save profile')) } finally { setSaving(false) } }
  const savePassword = async (event) => { event.preventDefault(); if (password.newPassword !== password.confirm) { toast.error('New passwords do not match'); return } setSaving(true); try { await updatePassword(password.currentPassword, password.newPassword); toast.success('Password updated. Please sign in again.') } catch (cause) { toast.error(errorMessage(cause, 'Could not update password')) } finally { setSaving(false) } }
  return <><Card className="settings-card"><CardBody><h3 className="settings-card__title">My Profile</h3><form className="settings-form" onSubmit={saveProfile}><FormGrid><FormField label="Full Name"><FormInput value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} disabled={saving} /></FormField><FormField label="Email"><FormInput type="email" value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} disabled={saving} /></FormField></FormGrid><FormActions><Button type="submit" disabled={saving}>Save Profile</Button></FormActions></form></CardBody></Card><Card className="settings-card"><CardBody><h3 className="settings-card__title">Password &amp; Security</h3><form className="settings-form" onSubmit={savePassword}><FormGrid><FormField label="Current Password"><FormInput type="password" value={password.currentPassword} onChange={(event) => setPassword((current) => ({ ...current, currentPassword: event.target.value }))} disabled={saving} /></FormField><FormField label="New Password"><FormInput type="password" value={password.newPassword} onChange={(event) => setPassword((current) => ({ ...current, newPassword: event.target.value }))} disabled={saving} /></FormField><FormField label="Confirm New Password"><FormInput type="password" value={password.confirm} onChange={(event) => setPassword((current) => ({ ...current, confirm: event.target.value }))} disabled={saving} /></FormField></FormGrid><FormActions><Button type="submit" variant="secondary" disabled={saving}>Update Password</Button></FormActions></form></CardBody></Card></>
}

function useFirmContextAndAuth() {
  const firm = useFirmContext()
  const { currentUser } = useAuth()
  return { ...firm, currentUser }
}
