-- Fail before rewriting any data. The runner wraps the full upgrade in one transaction.
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM users GROUP BY lower(trim(email)) HAVING count(*)>1)
 OR EXISTS (SELECT 1 FROM users WHERE trim(email)='' OR (password IS NOT NULL AND password !~ '^\$2[aby]\$[0-9]{2}\$.{53}$'))
 THEN RAISE EXCEPTION 'Resolve duplicate emails or unsupported credential hashes'; END IF;
 IF EXISTS (SELECT 1 FROM tasks t LEFT JOIN users u ON u.id=t.user_id WHERE u.id IS NULL)
 OR EXISTS (SELECT 1 FROM user_preferences p LEFT JOIN users u ON u.id=p.user_id WHERE u.id IS NULL)
 THEN RAISE EXCEPTION 'Resolve orphaned tasks or preferences'; END IF;
END $$;
UPDATE users SET email=lower(trim(email)),email_verified=coalesce(email_verified,false),name=coalesce(name,'');
ALTER TABLE users ALTER COLUMN email_verified SET NOT NULL, ALTER COLUMN name SET NOT NULL;
ALTER TABLE user_preferences ADD FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE tasks ADD FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE;
CREATE INDEX tasks_owner_time ON tasks(user_id,created_at DESC,id DESC);
CREATE INDEX tasks_owner_status_time ON tasks(user_id,status,created_at DESC,id DESC);

CREATE TABLE account (
 id text PRIMARY KEY, "userId" text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 "accountId" text NOT NULL, "providerId" text NOT NULL, password text, "accessToken" text,
 "refreshToken" text, "idToken" text, "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz,
 scope text, "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now(),
 UNIQUE("providerId","accountId")
);
CREATE INDEX account_user ON account("userId");
INSERT INTO account(id,"userId","accountId","providerId",password)
 SELECT id,id,id,'credential',password FROM users WHERE password IS NOT NULL;
ALTER TABLE users DROP COLUMN password;
CREATE TABLE session (
 id text PRIMARY KEY, token text NOT NULL UNIQUE, "userId" text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 "expiresAt" timestamptz NOT NULL, "ipAddress" text, "userAgent" text,
 "createdAt" timestamptz NOT NULL, "updatedAt" timestamptz NOT NULL
);
CREATE INDEX session_owner_idx ON session("userId");
CREATE TABLE verification (
 id text PRIMARY KEY, identifier text NOT NULL, value text NOT NULL, "expiresAt" timestamptz NOT NULL,
 "createdAt" timestamptz NOT NULL, "updatedAt" timestamptz NOT NULL
);
CREATE INDEX verification_lookup ON verification(identifier);
CREATE TABLE requests (bucket text PRIMARY KEY, hits integer NOT NULL, until_at timestamptz NOT NULL);
CREATE TABLE mail (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), recipient text NOT NULL, subject text NOT NULL,
 link text NOT NULL UNIQUE, created_at timestamptz NOT NULL DEFAULT now(),
 attempts integer NOT NULL DEFAULT 0, retry_at timestamptz NOT NULL DEFAULT now(), capture boolean NOT NULL
);
