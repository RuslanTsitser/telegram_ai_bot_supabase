#!/bin/bash
# Supabase CLI с аккаунтом этого проекта: bash scripts/sb.sh <команда>
# Токен берётся из .env, общий вход (supabase login) не используется.

root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
token=$(sed -nE "s/^(export )?SUPABASE_ACCESS_TOKEN=[\"']?([^\"'[:space:]]+).*/\2/p" "$root/.env" 2>/dev/null | tail -1)

if [ -z "$token" ]; then
  echo "Нет SUPABASE_ACCESS_TOKEN в $root/.env" >&2
  exit 1
fi

SUPABASE_ACCESS_TOKEN=$token exec supabase "$@"
