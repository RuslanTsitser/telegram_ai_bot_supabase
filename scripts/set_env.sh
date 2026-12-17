#!/bin/bash
# Отправляет .env в секреты функций. Токен аккаунта Supabase туда не попадает.

scripts=$(dirname "${BASH_SOURCE[0]}")
secrets=$(mktemp)
trap 'rm -f "$secrets"' EXIT

grep -vE '^(export )?SUPABASE_ACCESS_TOKEN=' "$scripts/../.env" > "$secrets"
bash "$scripts/sb.sh" secrets set --project-ref cmztehabpooymgggejgg --env-file "$secrets"
