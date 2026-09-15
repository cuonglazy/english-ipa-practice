"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

export type OrganizationResource<T> =
  | { status: "LOADING"; data: null; error: null }
  | { status: "SUCCESS"; data: T; error: null }
  | { status: "ERROR"; data: null; error: unknown };

type StoredResource<T> = OrganizationResource<T> & { scopeKey: string };

export function useOrganizationResource<T>(
  organizationId: string,
  organizationRevision: number,
  loader: (organizationId: string, signal: AbortSignal) => Promise<T>,
  enabled = true,
) {
  const scopeKey = `${organizationId}:${organizationRevision}`;
  const [attempt, setAttempt] = useState(0);
  const [stored, setStored] = useState<StoredResource<T>>({
    scopeKey: "",
    status: "LOADING",
    data: null,
    error: null,
  });

  useEffect(() => {
    if (!enabled || !organizationId) return;
    const controller = new AbortController();
    let current = true;
    const frame = window.requestAnimationFrame(() => {
      setStored({ scopeKey, status: "LOADING", data: null, error: null });
      void loader(organizationId, controller.signal).then(
        (data) => {
          if (current) setStored({ scopeKey, status: "SUCCESS", data, error: null });
        },
        (error: unknown) => {
          if (current) setStored({ scopeKey, status: "ERROR", data: null, error });
        },
      );
    });
    return () => {
      current = false;
      window.cancelAnimationFrame(frame);
      controller.abort();
    };
  }, [attempt, enabled, loader, organizationId, scopeKey]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  return useMemo(() => {
    if (!enabled || !organizationId || stored.scopeKey !== scopeKey) {
      return { status: "LOADING", data: null, error: null, reload } as const;
    }
    return { ...stored, reload };
  }, [enabled, organizationId, reload, scopeKey, stored]);
}
