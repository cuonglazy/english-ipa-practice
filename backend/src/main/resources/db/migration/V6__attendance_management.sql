ALTER TABLE attendance_sessions
    DROP CONSTRAINT ck_attendance_sessions_status;

ALTER TABLE attendance_sessions
    DROP CONSTRAINT ck_attendance_sessions_time_range;

ALTER TABLE attendance_sessions
    ADD COLUMN session_date DATE;

ALTER TABLE attendance_sessions
    ADD COLUMN title VARCHAR(160);

ALTER TABLE attendance_sessions
    ADD COLUMN note VARCHAR(1000);

ALTER TABLE attendance_sessions
    ADD COLUMN created_by_user_id UUID;

UPDATE attendance_sessions session
SET session_date = CAST(session.starts_at AS DATE);

UPDATE attendance_sessions session
SET created_by_user_id = (
    SELECT membership.user_id
    FROM organization_memberships membership
    WHERE membership.organization_id = session.organization_id
    ORDER BY membership.created_at, membership.id
    FETCH FIRST 1 ROW ONLY
);

UPDATE attendance_sessions
SET status = CASE
    WHEN status IN ('CLOSED', 'CANCELLED') THEN 'FINALIZED'
    ELSE 'OPEN'
END;

ALTER TABLE attendance_sessions
    ALTER COLUMN session_date SET NOT NULL;

ALTER TABLE attendance_sessions
    ALTER COLUMN created_by_user_id SET NOT NULL;

ALTER TABLE attendance_sessions
    ADD CONSTRAINT ck_attendance_sessions_status
        CHECK (status IN ('OPEN', 'FINALIZED'));

ALTER TABLE attendance_sessions
    ADD CONSTRAINT fk_attendance_sessions_created_by
        FOREIGN KEY (created_by_user_id) REFERENCES users (id) ON DELETE RESTRICT;

ALTER TABLE attendance_sessions
    ADD CONSTRAINT uk_attendance_sessions_id_organization_class
        UNIQUE (id, organization_id, class_id);

ALTER TABLE attendance_sessions
    ADD CONSTRAINT uk_attendance_sessions_class_date
        UNIQUE (organization_id, class_id, session_date);

DROP INDEX idx_attendance_sessions_organization_class_start;

ALTER TABLE attendance_sessions
    DROP COLUMN ends_at;

ALTER TABLE attendance_sessions
    DROP COLUMN starts_at;

ALTER TABLE organization_memberships
    ADD CONSTRAINT uk_organization_memberships_attendance_student
        UNIQUE (id, organization_id, user_id, role);

CREATE TABLE attendance_session_students (
    id UUID NOT NULL,
    organization_id UUID NOT NULL,
    class_id UUID NOT NULL,
    attendance_session_id UUID NOT NULL,
    student_user_id UUID NOT NULL,
    student_membership_id UUID NOT NULL,
    student_role VARCHAR(20) NOT NULL DEFAULT 'STUDENT',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_attendance_session_students PRIMARY KEY (id),
    CONSTRAINT fk_attendance_session_students_organization
        FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE RESTRICT,
    CONSTRAINT fk_attendance_session_students_session_tenant
        FOREIGN KEY (attendance_session_id, organization_id, class_id)
        REFERENCES attendance_sessions (id, organization_id, class_id) ON DELETE RESTRICT,
    CONSTRAINT fk_attendance_session_students_membership_tenant_role
        FOREIGN KEY (student_membership_id, organization_id, student_user_id, student_role)
        REFERENCES organization_memberships (id, organization_id, user_id, role) ON DELETE RESTRICT,
    CONSTRAINT fk_attendance_session_students_user
        FOREIGN KEY (student_user_id) REFERENCES users (id) ON DELETE RESTRICT,
    CONSTRAINT ck_attendance_session_students_role
        CHECK (student_role = 'STUDENT'),
    CONSTRAINT uk_attendance_session_students_session_user
        UNIQUE (attendance_session_id, student_user_id),
    CONSTRAINT uk_attendance_session_students_record_reference
        UNIQUE (id, organization_id, class_id, attendance_session_id, student_membership_id)
);

INSERT INTO attendance_session_students (
    id,
    organization_id,
    class_id,
    attendance_session_id,
    student_user_id,
    student_membership_id,
    student_role,
    created_at,
    updated_at
)
SELECT
    record.id,
    record.organization_id,
    session.class_id,
    record.attendance_session_id,
    membership.user_id,
    record.student_membership_id,
    'STUDENT',
    record.created_at,
    record.updated_at
FROM attendance_records record
JOIN attendance_sessions session
  ON session.id = record.attendance_session_id
 AND session.organization_id = record.organization_id
JOIN organization_memberships membership
  ON membership.id = record.student_membership_id
 AND membership.organization_id = record.organization_id;

ALTER TABLE attendance_records
    ADD COLUMN class_id UUID;

ALTER TABLE attendance_records
    ADD COLUMN attendance_session_student_id UUID;

ALTER TABLE attendance_records
    ADD COLUMN marked_by_user_id UUID;

ALTER TABLE attendance_records
    RENAME COLUMN recorded_at TO marked_at;

UPDATE attendance_records record
SET class_id = (
        SELECT session.class_id
        FROM attendance_sessions session
        WHERE session.id = record.attendance_session_id
          AND session.organization_id = record.organization_id
    ),
    attendance_session_student_id = record.id,
    marked_by_user_id = (
        SELECT session.created_by_user_id
        FROM attendance_sessions session
        WHERE session.id = record.attendance_session_id
          AND session.organization_id = record.organization_id
    );

ALTER TABLE attendance_records
    ALTER COLUMN class_id SET NOT NULL;

ALTER TABLE attendance_records
    ALTER COLUMN attendance_session_student_id SET NOT NULL;

ALTER TABLE attendance_records
    ALTER COLUMN marked_by_user_id SET NOT NULL;

ALTER TABLE attendance_records
    DROP CONSTRAINT fk_attendance_records_session_tenant;

ALTER TABLE attendance_records
    ADD CONSTRAINT fk_attendance_records_session_class_tenant
        FOREIGN KEY (attendance_session_id, organization_id, class_id)
        REFERENCES attendance_sessions (id, organization_id, class_id) ON DELETE RESTRICT;

ALTER TABLE attendance_records
    ADD CONSTRAINT fk_attendance_records_snapshot_tenant
        FOREIGN KEY (
            attendance_session_student_id,
            organization_id,
            class_id,
            attendance_session_id,
            student_membership_id
        )
        REFERENCES attendance_session_students (
            id,
            organization_id,
            class_id,
            attendance_session_id,
            student_membership_id
        ) ON DELETE RESTRICT;

ALTER TABLE attendance_records
    ADD CONSTRAINT fk_attendance_records_marked_by
        FOREIGN KEY (marked_by_user_id) REFERENCES users (id) ON DELETE RESTRICT;

ALTER TABLE attendance_records
    ADD CONSTRAINT uk_attendance_records_session_snapshot
        UNIQUE (attendance_session_id, attendance_session_student_id);

CREATE INDEX idx_attendance_sessions_class_date_status
    ON attendance_sessions (organization_id, class_id, session_date, status);

CREATE INDEX idx_attendance_session_students_session
    ON attendance_session_students (organization_id, class_id, attendance_session_id);

CREATE INDEX idx_attendance_session_students_student_history
    ON attendance_session_students (organization_id, student_user_id, attendance_session_id);

CREATE INDEX idx_attendance_records_snapshot
    ON attendance_records (attendance_session_student_id);
