"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { browserLogin, browserLogout, browserRefresh } from "@/lib/api/auth";
import { portalApi } from "@/lib/api/client";
import { PortalApiError } from "@/lib/api/errors";
import { getCurrentPortalUser } from "@/lib/api/users";
import type { CurrentPortalUser, LoginCredentials, PortalMembership } from "@/lib/api/types";
import { resolvePortalAccess, type PortalDestination, type StaffRole } from "@/lib/portal/access";
import { PortalOrganizationScope } from "@/lib/portal/organizationScope";

export type PortalSessionStatus = "BOOTSTRAPPING" | "AUTHENTICATED" | "UNAUTHENTICATED" | "ERROR";

type PortalSessionState = {
  status: PortalSessionStatus;
  user: CurrentPortalUser | null;
  memberships: PortalMembership[];
  staffMemberships: Array<PortalMembership & { role: StaffRole }>;
  activeMembership: (PortalMembership & { role: StaffRole }) | null;
  organizationRevision: number;
  hasNoMemberships: boolean;
  isStudentOnly: boolean;
  requiresSelection: boolean;
};

type PortalSessionContextValue = PortalSessionState & {
  signIn(credentials: LoginCredentials): Promise<PortalDestination>;
  signOut(): Promise<void>;
  retry(): Promise<void>;
  selectOrganization(organizationId: string): PortalDestination;
  destination(): PortalDestination;
};

const initialState: PortalSessionState = {
  status: "BOOTSTRAPPING",
  user: null,
  memberships: [],
  staffMemberships: [],
  activeMembership: null,
  organizationRevision: 0,
  hasNoMemberships: false,
  isStudentOnly: false,
  requiresSelection: false,
};

const PortalSessionContext = createContext<PortalSessionContextValue | null>(null);

function authenticatedState(user: CurrentPortalUser, activeOrganizationId: string | null, revision: number): PortalSessionState {
  const access = resolvePortalAccess(user.organizationMemberships, activeOrganizationId);
  return {
    status: "AUTHENTICATED",
    user,
    memberships: user.organizationMemberships,
    staffMemberships: access.staffMemberships,
    activeMembership: access.activeMembership,
    organizationRevision: revision,
    hasNoMemberships: access.hasNoMemberships,
    isStudentOnly: access.isStudentOnly,
    requiresSelection: access.requiresSelection,
  };
}

export function PortalSessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState(initialState);
  const requestVersion = useRef(0);
  const organizationScope = useRef(new PortalOrganizationScope());

  const clearSession = useCallback(() => {
    requestVersion.current += 1;
    organizationScope.current.switchTo(null);
    setState({ ...initialState, status: "UNAUTHENTICATED", organizationRevision: organizationScope.current.snapshot().revision });
  }, []);

  const loadCurrentUser = useCallback(async (version: number, signal?: AbortSignal) => {
    const user = await getCurrentPortalUser(signal);
    if (version !== requestVersion.current) return null;
    const initialAccess = resolvePortalAccess(user.organizationMemberships, null);
    const organizationId = initialAccess.staffMemberships.length === 1
      ? initialAccess.staffMemberships[0].organizationId
      : null;
    const scope = organizationScope.current.switchTo(organizationId);
    setState(authenticatedState(user, organizationId, scope.revision));
    return resolvePortalAccess(user.organizationMemberships, organizationId).destination;
  }, []);

  const bootstrap = useCallback(async () => {
    const version = ++requestVersion.current;
    try {
      await browserRefresh();
      await loadCurrentUser(version);
    } catch (error) {
      if (version !== requestVersion.current) return;
      portalApi.clearAccessToken();
      if (error instanceof PortalApiError && error.status === 401) {
        setState({ ...initialState, status: "UNAUTHENTICATED" });
      } else {
        setState({ ...initialState, status: "ERROR" });
      }
    }
  }, [loadCurrentUser]);

  const retry = useCallback(async () => {
    setState((current) => ({ ...current, status: "BOOTSTRAPPING" }));
    await bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    portalApi.onUnauthorized(() => {
      clearSession();
      router.replace("/portal/login");
    });
    const frame = window.requestAnimationFrame(() => { void bootstrap(); });
    return () => {
      window.cancelAnimationFrame(frame);
      portalApi.onUnauthorized(null);
      requestVersion.current += 1;
    };
  }, [bootstrap, clearSession, router]);

  const signIn = useCallback(async (credentials: LoginCredentials) => {
    const version = ++requestVersion.current;
    await browserLogin(credentials);
    const destination = await loadCurrentUser(version);
    if (!destination) throw new PortalApiError("UNAUTHORIZED", 401);
    return destination;
  }, [loadCurrentUser]);

  const signOut = useCallback(async () => {
    clearSession();
    try { await browserLogout(); } catch { /* Local session is cleared even if the backend is unavailable. */ }
    router.replace("/portal/login");
  }, [clearSession, router]);

  const selectOrganization = useCallback((organizationId: string) => {
    const selected = state.staffMemberships.find((membership) => membership.organizationId === organizationId);
    if (!selected || !state.user) return "/portal/access-denied";
    requestVersion.current += 1;
    const scope = organizationScope.current.switchTo(organizationId);
    setState(authenticatedState(state.user, organizationId, scope.revision));
    return resolvePortalAccess(state.memberships, organizationId).destination;
  }, [state.memberships, state.staffMemberships, state.user]);

  const destination = useCallback(() => resolvePortalAccess(
    state.memberships,
    state.activeMembership?.organizationId ?? null,
  ).destination, [state.activeMembership?.organizationId, state.memberships]);

  const value = useMemo<PortalSessionContextValue>(() => ({
    ...state,
    signIn,
    signOut,
    retry,
    selectOrganization,
    destination,
  }), [destination, retry, selectOrganization, signIn, signOut, state]);

  return <PortalSessionContext.Provider value={value}>{children}</PortalSessionContext.Provider>;
}

export function usePortalSession() {
  const value = useContext(PortalSessionContext);
  if (!value) throw new Error("usePortalSession must be used inside PortalSessionProvider");
  return value;
}
