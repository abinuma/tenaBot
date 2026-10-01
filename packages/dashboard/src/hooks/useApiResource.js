import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from '../api/client.js';

/** Fetch an authenticated API resource with cancellation and explicit UI states. */
export function useApiResource(path, { enabled = true, initialValue = null } = {}) {
  const [data, setData] = useState(initialValue);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(Boolean(enabled));
  const requestId = useRef(0);

  const reload = useCallback(async () => {
    if (!enabled) return null;
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const result = await apiRequest(path);
      if (currentRequest === requestId.current) setData(result);
      return result;
    } catch (requestError) {
      if (currentRequest === requestId.current) setError(requestError);
      throw requestError;
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [enabled, path]);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return undefined;
    }
    reload().catch(() => {});
    return () => {
      requestId.current += 1;
    };
  }, [enabled, reload]);

  return { data, setData, error, loading, reload };
}

export function usePaginatedResource(path, { initialPage = 1, limit = 20, enabled = true } = {}) {
  const [page, setPage] = useState(initialPage);
  const resource = useApiResource(
    `${path}${path.includes('?') ? '&' : '?'}page=${page}&limit=${limit}`,
    { enabled }
  );
  const pagination = resource.data?.pagination ?? resource.data?.meta ?? null;
  return {
    ...resource,
    page,
    limit,
    total: pagination?.total ?? 0,
    totalPages: pagination?.totalPages ?? Math.ceil((pagination?.total ?? 0) / limit),
    setPage,
  };
}
