#!/usr/bin/env bash
set -u
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/fbl.conf"

PID="${1:-}"
if ! [[ "$PID" =~ ^[0-9]+$ ]] || [ "$PID" -le 0 ]; then
  echo "Usage: $0 <PID>"
  exit 2
fi

if [ ! -d "/proc/$PID" ]; then
  echo "ERROR: PID $PID does not exist"
  exit 3
fi

echo "===== PROCESS DIAGNOSIS ====="
echo "Time: $(date -Is)"
echo "PID: $PID"
ps -p "$PID" -o pid,ppid,user,stat,etime,%cpu,%mem,rss,vsz,lstart,cmd
echo
echo "Executable: $(readlink -f "/proc/$PID/exe" 2>/dev/null || true)"
echo "Cgroup:"
cat "/proc/$PID/cgroup" 2>/dev/null || true
echo
echo "Open files count:"
ls -1 "/proc/$PID/fd" 2>/dev/null | wc -l
echo
echo "Threads:"
ls -1 "/proc/$PID/task" 2>/dev/null | wc -l
echo
echo "Resource counters:"
cat "/proc/$PID/status" 2>/dev/null |
  grep -E 'Name|State|Threads|VmPeak|VmSize|VmRSS|VmSwap|voluntary_ctxt_switches|nonvoluntary_ctxt_switches' || true
echo
echo "Recent process-related kernel messages:"
journalctl -k --since "10 minutes ago" --no-pager 2>/dev/null |
  grep -Ei "oom|out of memory|killed process|segfault|hung|blocked" | tail -30 || true
echo
echo "Possible systemd unit:"
systemctl status "$PID" --no-pager 2>/dev/null || true
