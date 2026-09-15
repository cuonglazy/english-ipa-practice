export type OrganizationRole = "OWNER" | "ADMIN" | "TEACHER" | "STUDENT";

export type PortalUserSummary = {
  id: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
};

export type PortalMembership = {
  organizationId: string;
  organizationName: string;
  role: OrganizationRole;
};

export type CurrentPortalUser = PortalUserSummary & {
  organizationMemberships: PortalMembership[];
};

export type BrowserAuthResponse = {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  user: PortalUserSummary;
};

export type ApiErrorPayload = {
  timestamp?: string;
  status: number;
  code: string;
  message?: string;
  path?: string;
  fieldErrors?: Record<string, string>;
};

export type LoginCredentials = {
  email: string;
  password: string;
};
