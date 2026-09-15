ALTER TABLE organizations
    ADD COLUMN timezone VARCHAR(64) NOT NULL DEFAULT 'UTC';

ALTER TABLE organizations
    ADD COLUMN country_code VARCHAR(2);

ALTER TABLE organizations
    ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE';

ALTER TABLE organizations
    ADD CONSTRAINT ck_organizations_country_code
        CHECK (country_code IS NULL OR country_code = UPPER(country_code));

ALTER TABLE organizations
    ADD CONSTRAINT ck_organizations_status
        CHECK (status IN ('ACTIVE', 'SUSPENDED'));

CREATE TABLE organization_invitations (
    id UUID NOT NULL,
    organization_id UUID NOT NULL,
    email VARCHAR(320) NOT NULL,
    role VARCHAR(20) NOT NULL,
    token_hash VARCHAR(64) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    accepted_at TIMESTAMP WITH TIME ZONE,
    revoked_at TIMESTAMP WITH TIME ZONE,
    invited_by_user_id UUID NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_organization_invitations PRIMARY KEY (id),
    CONSTRAINT fk_organization_invitations_organization
        FOREIGN KEY (organization_id) REFERENCES organizations (id) ON DELETE CASCADE,
    CONSTRAINT fk_organization_invitations_inviter
        FOREIGN KEY (invited_by_user_id) REFERENCES users (id) ON DELETE RESTRICT,
    CONSTRAINT uk_organization_invitations_token_hash UNIQUE (token_hash),
    CONSTRAINT ck_organization_invitations_email_normalized CHECK (email = LOWER(email)),
    CONSTRAINT ck_organization_invitations_role CHECK (role IN ('ADMIN', 'TEACHER', 'STUDENT')),
    CONSTRAINT ck_organization_invitations_hash_length CHECK (CHAR_LENGTH(token_hash) = 64),
    CONSTRAINT ck_organization_invitations_expiration CHECK (expires_at > created_at),
    CONSTRAINT ck_organization_invitations_state
        CHECK (accepted_at IS NULL OR revoked_at IS NULL)
);

CREATE INDEX idx_organization_invitations_organization_created
    ON organization_invitations (organization_id, created_at);

CREATE INDEX idx_organization_invitations_email
    ON organization_invitations (email);

CREATE INDEX idx_organization_invitations_expiration
    ON organization_invitations (expires_at);
