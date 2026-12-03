let activeFirmId = null
const listeners = new Set()

export function setActiveFirmId(firmId) {
  const next = firmId ?? null
  if (next === activeFirmId) return
  activeFirmId = next
  listeners.forEach((listener) => listener(activeFirmId))
}

export function getActiveFirmId() {
  return activeFirmId
}

export function subscribeToActiveFirm(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
