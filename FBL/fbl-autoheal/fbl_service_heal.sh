#!/usr/bin/env bash
set -u
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/fbl.conf"

SERVICE="${1:-}"
MODE="${2:-both}"   # cpu, ram, both

if [ -z "$SERVICE" ]; then
  echo "Usage: $0 <systemd-service> [cpu|ram|both]"
  exit 2
fi

if ! grep -qE "^${SERVICE}\|" "$APPROVED_SERVICES_FILE"; then
  echo "BLOCKED: service is not present in approved_services.conf"
  exit 10
fi

line="$(grep -E "^${SERVICE}\|" "$APPROVED_SERVICES_FILE" | tail -1)"
IFS='|' read -r name cpu_ok ram_ok max_restarts <<< "$line"

case "$MODE" in
  cpu) [ "$cpu_ok" = "YES" ] || { echo "BLOCKED: CPU healing not approved"; exit 11; } ;;
  ram) [ "$ram_ok" = "YES" ] || { echo "BLOCKED: RAM healing not approved"; exit 12; } ;;
  both) [ "$cpu_ok" = "YES" ] && [ "$ram_ok" = "YES" ] || { echo "BLOCKED: both healing modes not approved"; exit 13; } ;;
  *) echo "Invalid mode"; exit 2 ;;
esac

if ! systemctl cat "$SERVICE" >/dev/null 2>&1; then
  echo "ERROR: systemd service not found: $SERVICE"
  exit 14
fi

if [ "$DRY_RUN" = "1" ]; then
  echo "DRY_RUN: would execute: systemctl restart $SERVICE"
  exit 0
fi

echo "Restarting approved service: $SERVICE"
systemctl restart "$SERVICE"
rc=$?

if [ "$rc" -ne 0 ]; then
  echo "RESTART_FAILED|$SERVICE|rc=$rc"
  exit "$rc"
fi

echo "RESTART_REQUEST_ACCEPTED|$SERVICE"
exit 0
