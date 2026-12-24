import { useCallback, useEffect, useRef, useState } from 'react';

export default function useApiTask(initialData = null) {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const active = useRef(true);

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);

  const execute = useCallback(async (task) => {
    if (typeof task !== 'function') {
      throw new TypeError('useApiTask execute expects an API function.');
    }

    if (active.current) {
      setLoading(true);
      setError('');
    }

    try {
      const result = await task();
      if (active.current) {
        setData(result);
        setLoading(false);
      }
      return { ok: true, data: result };
    } catch (requestError) {
      const message = requestError instanceof Error
        ? requestError.message
        : 'Unable to complete the request.';
      if (active.current) {
        setError(message);
        setLoading(false);
      }
      return { ok: false, error: message };
    }
  }, []);

  const reset = useCallback(() => {
    if (!active.current) return;
    setData(initialData);
    setLoading(false);
    setError('');
  }, [initialData]);

  return { data, loading, error, execute, reset };
}
