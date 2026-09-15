package com.evolve.platform.common.api;

import org.springframework.http.HttpStatus;

public enum ApiErrorCode {
    VALIDATION_ERROR(HttpStatus.BAD_REQUEST, "Request validation failed."),
    EMAIL_ALREADY_EXISTS(HttpStatus.CONFLICT, "An account with this email already exists."),
    INVALID_CREDENTIALS(HttpStatus.UNAUTHORIZED, "Email or password is incorrect."),
    UNAUTHORIZED(HttpStatus.UNAUTHORIZED, "Authentication is required."),
    FORBIDDEN(HttpStatus.FORBIDDEN, "You do not have permission to access this resource."),
    REFRESH_TOKEN_INVALID(HttpStatus.UNAUTHORIZED, "Refresh token is invalid or has already been used."),
    REFRESH_TOKEN_EXPIRED(HttpStatus.UNAUTHORIZED, "Refresh token has expired."),
    EMAIL_VERIFICATION_TOKEN_INVALID(HttpStatus.BAD_REQUEST, "Email verification token is invalid or has already been used."),
    EMAIL_VERIFICATION_TOKEN_EXPIRED(HttpStatus.GONE, "Email verification token has expired."),
    PASSWORD_RESET_TOKEN_INVALID(HttpStatus.BAD_REQUEST, "Password reset token is invalid or has already been used."),
    PASSWORD_RESET_TOKEN_EXPIRED(HttpStatus.GONE, "Password reset token has expired."),
    EMAIL_NOT_VERIFIED(HttpStatus.FORBIDDEN, "Email verification is required for this action."),
    PASSWORD_RESET_REQUIRED(HttpStatus.FORBIDDEN, "Password reset is required before login."),
    ORGANIZATION_NOT_FOUND(HttpStatus.NOT_FOUND, "Organization was not found."),
    ORGANIZATION_SLUG_EXISTS(HttpStatus.CONFLICT, "An organization with this slug already exists."),
    MEMBERSHIP_NOT_FOUND(HttpStatus.NOT_FOUND, "Organization membership was not found."),
    MEMBERSHIP_ALREADY_EXISTS(HttpStatus.CONFLICT, "The user is already a member of this organization."),
    INSUFFICIENT_ORGANIZATION_ROLE(HttpStatus.FORBIDDEN, "Your organization role does not permit this action."),
    LAST_OWNER_PROTECTED(HttpStatus.CONFLICT, "The organization's last owner cannot be demoted or removed."),
    INVITATION_NOT_FOUND(HttpStatus.NOT_FOUND, "Organization invitation was not found."),
    INVITATION_EXPIRED(HttpStatus.GONE, "Organization invitation has expired."),
    INVITATION_INVALID(HttpStatus.BAD_REQUEST, "Organization invitation is invalid or revoked."),
    INVITATION_EMAIL_MISMATCH(HttpStatus.FORBIDDEN, "Invitation email does not match the authenticated user."),
    INVITATION_ALREADY_ACCEPTED(HttpStatus.CONFLICT, "Organization invitation has already been accepted."),
    CLASS_NOT_FOUND(HttpStatus.NOT_FOUND, "Classroom was not found."),
    CLASS_CODE_EXISTS(HttpStatus.CONFLICT, "A classroom with this code already exists in the organization."),
    CLASS_ARCHIVED(HttpStatus.CONFLICT, "Archived classrooms cannot receive new members."),
    CLASS_MEMBER_NOT_FOUND(HttpStatus.NOT_FOUND, "Classroom member was not found."),
    CLASS_MEMBER_ALREADY_EXISTS(HttpStatus.CONFLICT, "The user is already assigned to this classroom."),
    INVALID_CLASS_ROLE(HttpStatus.BAD_REQUEST, "Classroom role must be TEACHER or STUDENT."),
    USER_NOT_ORGANIZATION_MEMBER(HttpStatus.NOT_FOUND, "The user is not an eligible organization member."),
    USER_NOT_ELIGIBLE_FOR_CLASS_ROLE(HttpStatus.CONFLICT, "The organization role is not eligible for this classroom role."),
    CLASS_ASSIGNMENTS_EXIST(HttpStatus.CONFLICT, "Remove classroom assignments before changing or removing this organization membership."),
    NOT_ASSIGNED_TEACHER(HttpStatus.FORBIDDEN, "You must be an assigned teacher for this classroom."),
    INVALID_CLASS_DATES(HttpStatus.BAD_REQUEST, "Classroom start date must not be after its end date."),
    BULK_LIMIT_EXCEEDED(HttpStatus.BAD_REQUEST, "A bulk classroom request may contain at most 100 users."),
    ATTENDANCE_SESSION_NOT_FOUND(HttpStatus.NOT_FOUND, "Attendance session was not found."),
    ATTENDANCE_SESSION_FINALIZED(HttpStatus.CONFLICT, "Finalized attendance cannot be modified."),
    ATTENDANCE_SESSION_ALREADY_EXISTS(HttpStatus.CONFLICT, "An attendance session already exists for this classroom and date."),
    ATTENDANCE_RECORD_INVALID(HttpStatus.BAD_REQUEST, "Attendance record is invalid."),
    STUDENT_NOT_IN_ATTENDANCE_SESSION(HttpStatus.BAD_REQUEST, "Student is not part of this attendance session."),
    DUPLICATE_ATTENDANCE_ENTRY(HttpStatus.BAD_REQUEST, "Each student may appear only once in a bulk attendance request."),
    INVALID_ATTENDANCE_STATUS(HttpStatus.BAD_REQUEST, "Attendance status must be PRESENT, ABSENT, LATE, or EXCUSED."),
    ATTENDANCE_BULK_LIMIT_EXCEEDED(HttpStatus.BAD_REQUEST, "A bulk attendance request may contain at most 100 records."),
    ATTENDANCE_DATE_INVALID(HttpStatus.BAD_REQUEST, "Attendance date range is invalid."),
    ATTENDANCE_REOPEN_FORBIDDEN(HttpStatus.FORBIDDEN, "Only organization owners and administrators may reopen attendance."),
    ATTENDANCE_HISTORY_EXISTS(HttpStatus.CONFLICT, "Attendance history must be retained for this organization membership."),
    INTERNAL_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "An unexpected error occurred.");

    private final HttpStatus status;
    private final String message;

    ApiErrorCode(HttpStatus status, String message) {
        this.status = status;
        this.message = message;
    }

    public HttpStatus getStatus() {
        return status;
    }

    public String getMessage() {
        return message;
    }
}
