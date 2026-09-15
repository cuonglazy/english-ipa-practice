CREATE TABLE organizations (
    id UUID NOT NULL,
    name VARCHAR(160) NOT NULL,
    slug VARCHAR(80) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_organizations PRIMARY KEY (id),
    CONSTRAINT uk_organizations_slug UNIQUE (slug),
    CONSTRAINT ck_organizations_slug_normalized CHECK (slug = LOWER(slug))
);

CREATE TABLE users (
    id UUID NOT NULL,
    email VARCHAR(320) NOT NULL,
    display_name VARCHAR(120) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_users PRIMARY KEY (id),
    CONSTRAINT uk_users_email UNIQUE (email),
    CONSTRAINT ck_users_email_normalized CHECK (email = LOWER(email))
);

CREATE TABLE organization_memberships (
    id UUID NOT NULL,
    organization_id UUID NOT NULL,
    user_id UUID NOT NULL,
    role VARCHAR(20) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_organization_memberships PRIMARY KEY (id),
    CONSTRAINT fk_organization_memberships_organization
        FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE RESTRICT,
    CONSTRAINT fk_organization_memberships_user
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT,
    CONSTRAINT uk_organization_memberships_organization_user
        UNIQUE (organization_id, user_id),
    CONSTRAINT uk_organization_memberships_id_organization
        UNIQUE (id, organization_id),
    CONSTRAINT ck_organization_memberships_role
        CHECK (role IN ('OWNER', 'ADMIN', 'TEACHER', 'STUDENT'))
);

CREATE TABLE classes (
    id UUID NOT NULL,
    organization_id UUID NOT NULL,
    name VARCHAR(120) NOT NULL,
    code VARCHAR(40) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_classes PRIMARY KEY (id),
    CONSTRAINT fk_classes_organization
        FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE RESTRICT,
    CONSTRAINT uk_classes_organization_code UNIQUE (organization_id, code),
    CONSTRAINT uk_classes_id_organization UNIQUE (id, organization_id),
    CONSTRAINT ck_classes_code_normalized CHECK (code = LOWER(code))
);

CREATE TABLE class_members (
    id UUID NOT NULL,
    organization_id UUID NOT NULL,
    class_id UUID NOT NULL,
    membership_id UUID NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_class_members PRIMARY KEY (id),
    CONSTRAINT fk_class_members_organization
        FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE RESTRICT,
    CONSTRAINT fk_class_members_class_tenant
        FOREIGN KEY (class_id, organization_id)
        REFERENCES classes (id, organization_id) ON DELETE RESTRICT,
    CONSTRAINT fk_class_members_membership_tenant
        FOREIGN KEY (membership_id, organization_id)
        REFERENCES organization_memberships (id, organization_id) ON DELETE RESTRICT,
    CONSTRAINT uk_class_members_class_membership UNIQUE (class_id, membership_id)
);

CREATE TABLE attendance_sessions (
    id UUID NOT NULL,
    organization_id UUID NOT NULL,
    class_id UUID NOT NULL,
    starts_at TIMESTAMP WITH TIME ZONE NOT NULL,
    ends_at TIMESTAMP WITH TIME ZONE,
    status VARCHAR(20) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_attendance_sessions PRIMARY KEY (id),
    CONSTRAINT fk_attendance_sessions_organization
        FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE RESTRICT,
    CONSTRAINT fk_attendance_sessions_class_tenant
        FOREIGN KEY (class_id, organization_id)
        REFERENCES classes (id, organization_id) ON DELETE RESTRICT,
    CONSTRAINT uk_attendance_sessions_id_organization UNIQUE (id, organization_id),
    CONSTRAINT ck_attendance_sessions_status
        CHECK (status IN ('SCHEDULED', 'OPEN', 'CLOSED', 'CANCELLED')),
    CONSTRAINT ck_attendance_sessions_time_range
        CHECK (ends_at IS NULL OR ends_at >= starts_at)
);

CREATE TABLE attendance_records (
    id UUID NOT NULL,
    organization_id UUID NOT NULL,
    attendance_session_id UUID NOT NULL,
    student_membership_id UUID NOT NULL,
    status VARCHAR(20) NOT NULL,
    recorded_at TIMESTAMP WITH TIME ZONE NOT NULL,
    note VARCHAR(500),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_attendance_records PRIMARY KEY (id),
    CONSTRAINT fk_attendance_records_organization
        FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE RESTRICT,
    CONSTRAINT fk_attendance_records_session_tenant
        FOREIGN KEY (attendance_session_id, organization_id)
        REFERENCES attendance_sessions (id, organization_id) ON DELETE RESTRICT,
    CONSTRAINT fk_attendance_records_student_membership_tenant
        FOREIGN KEY (student_membership_id, organization_id)
        REFERENCES organization_memberships (id, organization_id) ON DELETE RESTRICT,
    CONSTRAINT uk_attendance_records_session_student
        UNIQUE (attendance_session_id, student_membership_id),
    CONSTRAINT ck_attendance_records_status
        CHECK (status IN ('PRESENT', 'ABSENT', 'LATE', 'EXCUSED'))
);

CREATE INDEX idx_organization_memberships_user
    ON organization_memberships (user_id);

CREATE INDEX idx_class_members_organization_class
    ON class_members (organization_id, class_id);

CREATE INDEX idx_class_members_membership
    ON class_members (membership_id);

CREATE INDEX idx_attendance_sessions_organization_class_start
    ON attendance_sessions (organization_id, class_id, starts_at);

CREATE INDEX idx_attendance_records_organization_session
    ON attendance_records (organization_id, attendance_session_id);

CREATE INDEX idx_attendance_records_student_membership
    ON attendance_records (student_membership_id);
