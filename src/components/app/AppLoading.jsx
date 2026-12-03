export default function AppLoading({ label = 'Loading workspace' }) {
  return (
    <div className="app-loading-screen" role="status" aria-live="polite">
      <span className="app-loading-screen__mark" aria-hidden="true">V</span>
      <span className="app-loading-screen__spinner" aria-hidden="true" />
      <span>{label}…</span>
    </div>
  )
}
