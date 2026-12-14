import { useCallback, useEffect, useState } from "react";
import { json } from "./state";

export type FileState<T> = {
  path: string;
  value?: T;
  error?: string;
  retry: () => void;
};

export function useFile<T>(path: string): FileState<T> | undefined {
  const [attempt, setAttempt] = useState(0);
  const [data, set] = useState<{
    path: string;
    attempt: number;
    value?: T;
    error?: string;
  }>();

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    const c = new AbortController();
    json<T>(path, c.signal)
      .then((value) => set({ path, attempt, value }))
      .catch((err) => {
        if (!c.signal.aborted) {
          set({
            path,
            attempt,
            error: err instanceof Error ? err.message : "Failed to load",
          });
        }
      });
    return () => c.abort();
  }, [path, attempt]);

  if (data?.path !== path || data.attempt !== attempt) {
    return undefined;
  }
  return { path: data.path, value: data.value, error: data.error, retry };
}
