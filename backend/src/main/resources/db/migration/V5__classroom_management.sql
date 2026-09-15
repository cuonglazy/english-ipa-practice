ALTER TABLE classes
    ADD COLUMN description VARCHAR(1000);

ALTER TABLE classes
    ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE';

ALTER TABLE classes
    ADD COLUMN start_date DATE;

ALTER TABLE classes
    ADD COLUMN end_date DATE;

ALTER TABLE classes
    ADD CONSTRAINT ck_classes_status
        CHECK (status IN ('ACTIVE', 'ARCHIVED'));

ALTER TABLE classes
    ADD CONSTRAINT ck_classes_date_range
        CHECK (start_date IS NULL OR end_date IS NULL OR start_date <= end_date);

ALTER TABLE organization_memberships
    ADD CONSTRAINT uk_organization_memberships_class_role
        UNIQUE (id, organization_id, role);

ALTER TABLE class_members
    ADD COLUMN class_role VARCHAR(20);

UPDATE class_members class_member
SET class_role = (
    SELECT membership.role
    FROM organization_memberships membership
    WHERE membership.id = class_member.membership_id
      AND membership.organization_id = class_member.organization_id
);

ALTER TABLE class_members
    ALTER COLUMN class_role SET NOT NULL;

ALTER TABLE class_members
    ADD CONSTRAINT ck_class_members_role
        CHECK (class_role IN ('TEACHER', 'STUDENT'));

ALTER TABLE class_members
    ADD CONSTRAINT fk_class_members_membership_role_tenant
        FOREIGN KEY (membership_id, organization_id, class_role)
        REFERENCES organization_memberships (id, organization_id, role) ON DELETE RESTRICT;

CREATE INDEX idx_classes_organization_status
    ON classes (organization_id, status);

CREATE INDEX idx_class_members_class_role
    ON class_members (organization_id, class_id, class_role);
