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

export type PageResponse<T> = {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

export type ClassroomStatus = "ACTIVE" | "ARCHIVED";
export type ClassRole = "TEACHER" | "STUDENT";

export type ClassroomListItem = {
  id: string;
  organizationId: string;
  name: string;
  code: string;
  description: string | null;
  status: ClassroomStatus;
  startDate: string | null;
  endDate: string | null;
};

export type ClassroomDetail = ClassroomListItem & {
  teacherCount: number;
  studentCount: number;
  createdAt: string;
  updatedAt: string;
};

export type ClassMember = {
  classMemberId: string;
  userId: string;
  displayName: string;
  email: string;
  classRole: ClassRole;
  organizationRole: OrganizationRole;
  joinedAt: string;
};

export type AttendanceRecordStatus = "PRESENT" | "ABSENT" | "LATE" | "EXCUSED";
export type AttendanceSessionStatus = "OPEN" | "FINALIZED";

export type AttendanceActor = {
  userId: string;
  displayName: string;
};

export type AttendanceSessionListItem = {
  id: string;
  sessionDate: string;
  title: string | null;
  status: AttendanceSessionStatus;
  createdBy: AttendanceActor;
  createdAt: string;
};

export type AttendanceSessionDetail = AttendanceSessionListItem & {
  organizationId: string;
  classroomId: string;
  note: string | null;
  present: number;
  absent: number;
  late: number;
  excused: number;
  unmarked: number;
  totalStudents: number;
  updatedAt: string;
};

export type AttendanceRosterItem = {
  studentId: string;
  displayName: string;
  email: string;
  status: AttendanceRecordStatus | null;
  note: string | null;
  markedAt: string | null;
  markedBy: AttendanceActor | null;
};

export type ClassAttendanceSummary = {
  sessionCount: number;
  studentSnapshotCount: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
  unmarkedCount: number;
  attendanceRate: number | null;
};

export type CreateAttendanceSessionInput = {
  sessionDate: string;
  title?: string;
  note?: string;
};

export type BulkAttendanceEntry = {
  studentId: string;
  status: AttendanceRecordStatus;
  note?: string | null;
};

export type AttendanceRecord = BulkAttendanceEntry & {
  id: string;
  sessionId: string;
  markedAt: string;
  markedBy: AttendanceActor;
};

export type BulkAttendanceResponse = {
  records: AttendanceRecord[];
};

export type OrganizationStatus = "ACTIVE" | "SUSPENDED";

export type OrganizationDetail = {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  countryCode: string | null;
  status: OrganizationStatus;
  createdAt: string;
  updatedAt: string;
};

export type OrganizationAdminSummary = {
  teachers: number;
  students: number;
  admins: number;
  classes: number;
  activeMembers: number;
};

export type DirectoryMember = {
  membershipId: string;
  userId: string;
  displayName: string;
  email: string;
  organizationRole: OrganizationRole;
};

export type OrganizationInvitation = {
  id: string;
  organizationId: string;
  email: string;
  role: OrganizationRole;
  expiresAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
  invitedByUserId: string;
  createdAt: string;
};

export type CreateClassroomInput = {
  name: string;
  code?: string;
  description?: string;
  startDate?: string;
  endDate?: string;
};

export type CreateInvitationInput = {
  email: string;
  role: Exclude<OrganizationRole, "OWNER">;
};

export type UpdateOrganizationInput = {
  name?: string;
  timezone?: string;
  countryCode?: string;
};
