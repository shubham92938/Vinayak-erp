import { useCallback, useEffect, useRef, useState } from 'react'

export default function useApiAction(action) {
  const [pending, setPending] = useState(false)
  const busy = useRef(false)
  const actionRef = useRef(action)
  useEffect(() => {
    actionRef.current = action
  }, [action])

  const run = useCallback(async (...args) => {
    if (busy.current) {
      throw Object.assign(new Error('Request already in progress'), {
        code: 'REQUEST_IN_PROGRESS',
      })
    }
    busy.current = true
    setPending(true)
    try {
      return await actionRef.current(...args)
    } finally {
      busy.current = false
      setPending(false)
    }
  }, [])

  return { run, pending }
}
