export const FARMER_TYPES = ['Big Farmer', 'Small Farmer']

export const FARMER_SUBSIDY_RATES = Object.freeze({
  'Big Farmer': 55,
  'Small Farmer': 45,
})

// The business rule is configurable because the product brief does not define
// the hectare boundary. Do not invent a default: until the deployment supplies
// VITE_BIG_FARMER_MIN_HECTARES, hectares are stored but do not silently change
// the farmer type. Manual farmer-type selection remains available.
const configuredHectareThresholdValue = String(import.meta.env.VITE_BIG_FARMER_MIN_HECTARES ?? '').trim()
const configuredHectareThreshold = Number(configuredHectareThresholdValue)
export const BIG_FARMER_MIN_HECTARES = configuredHectareThresholdValue !== '' && Number.isFinite(configuredHectareThreshold) && configuredHectareThreshold >= 0
  ? configuredHectareThreshold
  : null

export function normalizeFarmerType(value, fallback = 'Small Farmer') {
  const normalized = String(value ?? '').trim().toLowerCase()
  if (normalized === 'big farmer' || normalized === 'big' || normalized === 'large farmer') return 'Big Farmer'
  if (normalized === 'small farmer' || normalized === 'small' || normalized === 'regular customer' || normalized === 'dealer') return 'Small Farmer'
  return FARMER_TYPES.includes(value) ? value : fallback
}

export function getSuggestedFarmerType(landAreaHectares) {
  const hectares = Number(landAreaHectares)
  if (!Number.isFinite(hectares) || hectares < 0 || BIG_FARMER_MIN_HECTARES === null) return null
  return hectares >= BIG_FARMER_MIN_HECTARES ? 'Big Farmer' : 'Small Farmer'
}

export function getFarmerSubsidyRate(farmerType) {
  return FARMER_SUBSIDY_RATES[normalizeFarmerType(farmerType)] ?? FARMER_SUBSIDY_RATES['Small Farmer']
}

export function calculateSubsidy({ subtotal = 0, taxTotal = 0, subsidyAmount, farmerType, subsidyRate } = {}) {
  const safeSubtotal = Math.max(0, Number(subtotal) || 0)
  const safeTax = Math.max(0, Number(taxTotal) || 0)
  const rate = Math.min(100, Math.max(0, Number.isFinite(Number(subsidyRate)) ? Number(subsidyRate) : getFarmerSubsidyRate(farmerType)))
  const defaultAmount = safeSubtotal * rate / 100
  const requestedAmount = subsidyAmount === undefined || subsidyAmount === '' ? defaultAmount : Number(subsidyAmount)
  const amount = Math.min(safeSubtotal + safeTax, Math.max(0, Number.isFinite(requestedAmount) ? requestedAmount : defaultAmount))
  const grossTotal = safeSubtotal + safeTax

  return {
    rate,
    defaultAmount,
    amount,
    grossTotal,
    payable: Math.max(0, grossTotal - amount),
  }
}

// The current API exposes a document discount, and applies it to the
// pre-tax subtotal before recomputing tax. A farmer subsidy is presented as a
// reduction of the gross bill, so scale the compatibility discount to keep the
// server-computed payable equal to grossTotal minus subsidyAmount.
export function getBackendCompatibleDiscount({ subtotal = 0, taxTotal = 0, grossTotal, subsidyAmount = 0 } = {}) {
  const safeSubtotal = Math.max(0, Number(subtotal) || 0)
  const safeTax = Math.max(0, Number(taxTotal) || 0)
  const safeGross = Math.max(0, Number(grossTotal) || safeSubtotal + safeTax)
  const safeSubsidy = Math.min(safeGross, Math.max(0, Number(subsidyAmount) || 0))
  if (safeSubtotal === 0 || safeGross === 0) return 0
  return Math.min(safeSubtotal, safeSubsidy * safeSubtotal / safeGross)
}

export function normalizeLandArea(value) {
  if (value === '' || value === null || value === undefined) return ''
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? number : ''
}

export const FARMER_PROFILE_NOTE_PREFIX = 'VINAYAK_FARMER_PROFILE:'

export function encodeFarmerProfile({ landAreaHectares = '', userNotes = '' } = {}) {
  const profile = {
    landAreaHectares: normalizeLandArea(landAreaHectares),
    userNotes: String(userNotes ?? ''),
  }
  return `${FARMER_PROFILE_NOTE_PREFIX}${JSON.stringify(profile)}`
}

export function decodeFarmerProfile(notes) {
  const source = String(notes ?? '')
  if (!source.startsWith(FARMER_PROFILE_NOTE_PREFIX)) {
    return { landAreaHectares: '', userNotes: source }
  }

  try {
    const profile = JSON.parse(source.slice(FARMER_PROFILE_NOTE_PREFIX.length))
    return {
      landAreaHectares: normalizeLandArea(profile.landAreaHectares),
      userNotes: String(profile.userNotes ?? ''),
    }
  } catch {
    return { landAreaHectares: '', userNotes: '' }
  }
}

export function buildSubsidyNote({ subsidyRate, subsidyAmount, farmerType, userNotes = '' } = {}) {
  const metadata = {
    subsidyRate: Number(subsidyRate) || 0,
    subsidyAmount: Number(subsidyAmount) || 0,
    farmerType: normalizeFarmerType(farmerType),
    userNotes: String(userNotes ?? ''),
  }
  return `VINAYAK_SALE_SUBSIDY:${JSON.stringify(metadata)}`
}

export function readSubsidyNote(notes) {
  const source = String(notes ?? '')
  const prefix = 'VINAYAK_SALE_SUBSIDY:'
  const prefixIndex = source.indexOf(prefix)
  if (prefixIndex === -1) return null
  try {
    const value = JSON.parse(source.slice(prefixIndex + prefix.length))
    return {
      farmerType: normalizeFarmerType(value.farmerType),
      subsidyRate: Number(value.subsidyRate) || 0,
      subsidyAmount: Number(value.subsidyAmount) || 0,
      userNotes: String(value.userNotes ?? ''),
    }
  } catch {
    return null
  }
}
