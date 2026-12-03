import { useCallback, useEffect, useRef, useState } from 'react'
import { useFirmContext } from '../context/hooks'

export default function useFirmQuery(fetcher, deps = [], { initialData = null, enabled = true } = {}) {
  const { currentFirmId } = useFirmContext()
  const [state, setState] = useState({
    data: initialData,
    loading: Boolean(enabled && currentFirmId),
    error: null,
    firmId: currentFirmId,
  })
  const requestRef = useRef(0)
  const fetcherRef = useRef(fetcher)
  const initialRef = useRef(initialData)

  useEffect(() => {
    fetcherRef.current = fetcher
  }, [fetcher])

  const run = useCallback(async () => {
    if (!enabled || !currentFirmId) {
      setState({
        data: initialRef.current,
        loading: false,
        error: null,
        firmId: currentFirmId,
      })
      return initialRef.current
    }

    const requestId = ++requestRef.current
    setState((current) => ({
      data: current.firmId === currentFirmId ? current.data : initialRef.current,
      loading: true,
      error: null,
      firmId: currentFirmId,
    }))

    try {
      const data = await fetcherRef.current(currentFirmId)
      if (requestRef.current === requestId) {
        setState({ data, loading: false, error: null, firmId: currentFirmId })
      }
      return data
    } catch (error) {
      if (requestRef.current === requestId) {
        setState((current) => ({ ...current, loading: false, error }))
      }
      return undefined
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentFirmId, enabled, ...deps])

  useEffect(() => {
    run()
  }, [run])

  const setData = useCallback((update) => {
    setState((current) => ({
      ...current,
      data: typeof update === 'function' ? update(current.data) : update,
    }))
  }, [])

  return {
    data: state.data,
    loading: state.loading,
    error: state.error,
    refresh: run,
    setData,
  }
}
