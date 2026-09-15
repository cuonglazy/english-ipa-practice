ALTER TABLE users
    ADD COLUMN email_verified BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE users
    ADD COLUMN email_verified_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE users
    ADD CONSTRAINT ck_users_email_verification
        CHECK ((email_verified = FALSE AND email_verified_at IS NULL)
            OR (email_verified = TRUE AND email_verified_at IS NOT NULL));

ALTER TABLE refresh_tokens
    ADD COLUMN family_id UUID;

ALTER TABLE refresh_tokens
    ADD COLUMN parent_token_id UUID;

ALTER TABLE refresh_tokens
    ADD COLUMN replaced_by_token_id UUID;

UPDATE refresh_tokens
SET family_id = id
WHERE family_id IS NULL;

ALTER TABLE refresh_tokens
    ALTER COLUMN family_id SET NOT NULL;

ALTER TABLE refresh_tokens
    ADD CONSTRAINT fk_refresh_tokens_parent
        FOREIGN KEY (parent_token_id) REFERENCES refresh_tokens (id) ON DELETE SET NULL;

ALTER TABLE refresh_tokens
    ADD CONSTRAINT fk_refresh_tokens_replacement
        FOREIGN KEY (replaced_by_token_id) REFERENCES refresh_tokens (id) ON DELETE SET NULL;

ALTER TABLE refresh_tokens
    ADD CONSTRAINT uk_refresh_tokens_parent UNIQUE (parent_token_id);

ALTER TABLE refresh_tokens
    ADD CONSTRAINT uk_refresh_tokens_replacement UNIQUE (replaced_by_token_id);

CREATE INDEX idx_refresh_tokens_family
    ON refresh_tokens (family_id);

CREATE TABLE email_verification_tokens (
    id UUID NOT NULL,
    user_id UUID NOT NULL,
    token_hash VARCHAR(64) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    consumed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_email_verification_tokens PRIMARY KEY (id),
    CONSTRAINT fk_email_verification_tokens_user
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT uk_email_verification_tokens_hash UNIQUE (token_hash),
    CONSTRAINT ck_email_verification_tokens_hash_length CHECK (CHAR_LENGTH(token_hash) = 64),
    CONSTRAINT ck_email_verification_tokens_expiration CHECK (expires_at > created_at)
);

CREATE INDEX idx_email_verification_tokens_user
    ON email_verification_tokens (user_id);

CREATE INDEX idx_email_verification_tokens_expiration
    ON email_verification_tokens (expires_at);

CREATE TABLE password_reset_tokens (
    id UUID NOT NULL,
    user_id UUID NOT NULL,
    token_hash VARCHAR(64) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    consumed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_password_reset_tokens PRIMARY KEY (id),
    CONSTRAINT fk_password_reset_tokens_user
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT uk_password_reset_tokens_hash UNIQUE (token_hash),
    CONSTRAINT ck_password_reset_tokens_hash_length CHECK (CHAR_LENGTH(token_hash) = 64),
    CONSTRAINT ck_password_reset_tokens_expiration CHECK (expires_at > created_at)
);

CREATE INDEX idx_password_reset_tokens_user
    ON password_reset_tokens (user_id);

CREATE INDEX idx_password_reset_tokens_expiration
    ON password_reset_tokens (expires_at);
