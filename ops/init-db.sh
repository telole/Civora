#!/bin/sh
# Run only on first boot of the official PostgreSQL image. The role used by
# the web server can own application tables but is not the cluster administrator.
set -eu
CIVORA_APP_SECRET="$(cat /run/secrets/db_app_password)"
[ "${#CIVORA_APP_SECRET}" -ge 40 ] || exit 1
export CIVORA_APP_SECRET
psql -X -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
\getenv app_password CIVORA_APP_SECRET
BEGIN;
CREATE ROLE civora_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD :'app_password';
REVOKE ALL ON DATABASE civora FROM PUBLIC;
ALTER DATABASE civora OWNER TO civora_app;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
ALTER SCHEMA public OWNER TO civora_app;
COMMIT;
SQL
unset CIVORA_APP_SECRET
