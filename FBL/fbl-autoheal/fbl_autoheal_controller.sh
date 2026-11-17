#!/usr/bin/env bash
set -u
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/fbl.conf"

SERVICE="${1:-}"
MODE="${2:-both}"       # cpu, ram, both
LOG="$LOG_DIR/controller_$(date +%Y%m%d_%H%M%S).log"
EVENT_ID="AH-$(date +%Y%m%d-%H%M%S)-$$"
LEDGER="$LEDGER_DIR/${EVENT_ID}.log"

log() { echo "[$(date -Is)] $*" | tee -a "$LOG"; }
ledger() { echo "[$(date -Is)] $*" >> "$LEDGER"; }

if [ -z "$SERVICE" ]; then
  echo "Usage: DRY_RUN=1 $0 <approved-service> [cpu|ram|both]"
  exit 2
fi

log "FBL Auto-Heal event $EVENT_ID started"
ledger "event_id=$EVENT_ID"
ledger "host=$(hostname -f 2>/dev/null || hostname)"
ledger "service=$SERVICE"
ledger "mode=$MODE"
ledger "dry_run=$DRY_RUN"

cpu_result="$("$SCRIPT_DIR/fbl_cpu_detect.sh")"
ram_result="$("$SCRIPT_DIR/fbl_ram_detect.sh")"

IFS='|' read -r cpu_status cpu_pct iowait cpu_pid cpu_cmd cpu_reason <<< "$cpu_result"
IFS='|' read -r ram_status ram_pct swap_pct ram_pid ram_cmd ram_rss ram_reason <<< "$ram_result"

log "CPU: status=$cpu_status cpu=${cpu_pct}% iowait=${iowait}% pid=$cpu_pid reason=$cpu_reason"
log "RAM: status=$ram_status ram=${ram_pct}% swap=${swap_pct}% pid=$ram_pid reason=$ram_reason"

ledger "cpu_status=$cpu_status"
ledger "cpu_percent=$cpu_pct"
ledger "cpu_iowait=$iowait"
ledger "cpu_pid=$cpu_pid"
ledger "cpu_reason=$cpu_reason"
ledger "ram_status=$ram_status"
ledger "ram_percent=$ram_pct"
ledger "swap_percent=$swap_pct"
ledger "ram_pid=$ram_pid"
ledger "ram_reason=$ram_reason"

heal_needed=0
if [ "$MODE" = "cpu" ] || [ "$MODE" = "both" ]; then
  [ "$cpu_status" = "CRITICAL" ] && heal_needed=1
fi
if [ "$MODE" = "ram" ] || [ "$MODE" = "both" ]; then
  [ "$ram_status" = "CRITICAL" ] && heal_needed=1
fi

if [ "$heal_needed" -eq 0 ]; then
  log "No critical condition requiring healing"
  ledger "result=NO_ACTION"
  exit 0
fi

if awk -v w="$iowait" -v x="$IOWAIT_BLOCK_AUTOHEAL" 'BEGIN{exit !(w>=x)}'; then
  log "Auto-heal blocked: high iowait suggests storage/I/O root cause"
  ledger "result=BLOCKED_HIGH_IOWAIT"
  exit 30
fi

if awk -v s="$swap_pct" -v x="$SWAP_BLOCK_AUTOHEAL" 'BEGIN{exit !(s>=x)}'; then
  log "Auto-heal blocked: high swap suggests broader memory pressure"
  ledger "result=BLOCKED_HIGH_SWAP"
  exit 31
fi

log "Process diagnosis for CPU PID $cpu_pid"
"$SCRIPT_DIR/fbl_process_diagnose.sh" "$cpu_pid" >> "$LOG" 2>&1 || true

log "Process diagnosis for RAM PID $ram_pid"
"$SCRIPT_DIR/fbl_process_diagnose.sh" "$ram_pid" >> "$LOG" 2>&1 || true

log "Calling service healing policy"
if "$SCRIPT_DIR/fbl_service_heal.sh" "$SERVICE" "$MODE" >> "$LOG" 2>&1; then
  ledger "action=systemctl_restart"
else
  ledger "result=HEAL_BLOCKED_OR_FAILED"
  exit 40
fi

if [ "$DRY_RUN" = "1" ]; then
  log "DRY_RUN complete; verification not treated as a real recovery"
  ledger "result=DRY_RUN"
  exit 0
fi

if "$SCRIPT_DIR/fbl_verify.sh" "$SERVICE" "$cpu_pct" "$ram_pct" >> "$LOG" 2>&1; then
  log "AUTO-HEAL SUCCESS"
  ledger "result=SUCCESS"
  exit 0
else
  log "AUTO-HEAL FAILED; escalation required"
  ledger "result=FAILED_ESCALATE"
  exit 50
fi
