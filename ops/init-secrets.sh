#!/bin/sh
# Fail on a second run. Rotating passwords requires a matching database ALTER ROLE.
set -eu
cd "$(dirname "$0")"
umask 077
command -v openssl >/dev/null
if ! mkdir -m 700 secrets; then
    echo 'Folder secrets sudah ada atau tidak dapat dibuat. Tidak ada kunci yang ditimpa.' >&2
    exit 1
fi
openssl rand -hex 32 >secrets/db_admin_password
openssl rand -hex 32 >secrets/db_app_password
printf 'postgres://civora_app:%s@db:5432/civora?sslmode=disable\n' "$(cat secrets/db_app_password)" >secrets/database_url
# Docker Compose bind-mounts individual source files; non-root containers must
# read them. The host directory remains 0700 and is never mounted wholesale.
chmod 0444 secrets/db_admin_password secrets/db_app_password secrets/database_url
echo 'Tiga file rahasia dibuat. Jangan masukkan folder secrets ke Git, ZIP, atau log.'
