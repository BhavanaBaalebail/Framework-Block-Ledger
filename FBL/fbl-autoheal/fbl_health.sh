#!/usr/bin/env bash
set -u
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/fbl.conf"

OUT="${1:-$LOG_DIR/health_$(date +%Y%m%d_%H%M%S).log}"

{
  echo "===== FBL SYSTEM HEALTH ====="
  date -Is
  echo "Host: $(hostname -f 2>/dev/null || hostname)"
  echo

  echo "===== CPU / LOAD ====="
  uptime
  if command -v mpstat >/dev/null 2>&1; then
    mpstat 1 1
  fi

  echo
  echo "===== MEMORY ====="
  free -h
  awk '/MemTotal|MemAvailable|SwapTotal|SwapFree|Dirty|Writeback/ {print}' /proc/meminfo

  echo
  echo "===== VMSTAT ====="
  vmstat 1 5

  echo
  echo "===== TOP CPU PROCESSES ====="
  ps -eo pid,ppid,user,stat,etime,%cpu,%mem,rss,comm,args --sort=-%cpu | head -16

  echo
  echo "===== TOP MEMORY PROCESSES ====="
  ps -eo pid,ppid,user,stat,etime,%cpu,%mem,rss,comm,args --sort=-%mem | head -16

  echo
  echo "===== OOM / MEMORY KERNEL EVENTS ====="
  journalctl -k --since "10 minutes ago" --no-pager 2>/dev/null |
    grep -Ei 'oom|out of memory|killed process|memory cgroup' || true

  echo
  echo "===== FAILED SERVICES ====="
  systemctl --failed --no-legend --no-pager 2>/dev/null || true

  echo
  echo "===== DISK SPACE QUICK CHECK ====="
  df -hT
} | tee "$OUT"

echo "Health report: $OUT"
