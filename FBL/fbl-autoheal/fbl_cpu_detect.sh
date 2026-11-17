#!/usr/bin/env bash
set -u
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/fbl.conf"

# Output:
# STATUS|CPU_PERCENT|IOWAIT_PERCENT|TOP_PID|TOP_COMMAND|REASON

read_cpu() {
  awk '/^cpu / {
    total=$2+$3+$4+$5+$6+$7+$8+$9+$10
    idle=$5+$6
    print total, idle
  }' /proc/stat
}

read -r t1 i1 < <(read_cpu)
sleep "$SAMPLE_SECONDS"
read -r t2 i2 < <(read_cpu)

dt=$((t2-t1))
di=$((i2-i1))

if [ "$dt" -le 0 ]; then
  echo "ERROR|0|0|0|unknown|invalid_cpu_sample"
  exit 2
fi

cpu=$(awk -v dt="$dt" -v di="$di" 'BEGIN {printf "%.1f", (1-di/dt)*100}')
iowait=$(awk '/^cpu / {total=$2+$3+$4+$5+$6+$7+$8+$9+$10; print ($6/total)*100}' /proc/stat)

topline="$(ps -eo pid=,%cpu=,comm= --sort=-%cpu | head -1)"
pid="$(awk '{print $1}' <<< "$topline")"
topcpu="$(awk '{print $2}' <<< "$topline")"
cmd="$(awk '{$1="";$2=""; sub(/^  */, ""); print}' <<< "$topline")"

status="NORMAL"
reason="below_threshold"

if awk -v c="$cpu" -v x="$CPU_CRITICAL" 'BEGIN{exit !(c>=x)}'; then
  status="CRITICAL"
  reason="cpu_above_critical"
elif awk -v c="$cpu" -v x="$CPU_WARNING" 'BEGIN{exit !(c>=x)}'; then
  status="WARNING"
  reason="cpu_above_warning"
fi

if awk -v w="$iowait" -v x="$IOWAIT_BLOCK_AUTOHEAL" 'BEGIN{exit !(w>=x)}'; then
  reason="${reason}_high_iowait"
fi

printf '%s|%s|%s|%s|%s|%s\n' "$status" "$cpu" "$iowait" "${pid:-0}" "${cmd:-unknown}" "$reason"
