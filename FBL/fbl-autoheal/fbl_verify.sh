#!/usr/bin/env bash
set -u
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/fbl.conf"

SERVICE="${1:-}"
BEFORE_CPU="${2:-}"
BEFORE_RAM="${3:-}"

if [ -z "$SERVICE" ]; then
  echo "Usage: $0 <service> [before_cpu] [before_ram]"
  exit 2
fi

sleep "$VERIFY_WAIT"

active="INACTIVE"
systemctl is-active --quiet "$SERVICE" && active="ACTIVE"

read_cpu() {
  awk '/^cpu / {
    total=$2+$3+$4+$5+$6+$7+$8+$9+$10
    idle=$5+$6
    print total, idle
  }' /proc/stat
}
read -r t1 i1 < <(read_cpu)
sleep 2
read -r t2 i2 < <(read_cpu)
cpu="$(awk -v dt="$((t2-t1))" -v di="$((i2-i1))" 'BEGIN{if(dt>0)printf "%.1f",(1-di/dt)*100;else print 0}')"

ram="$(awk '/^MemTotal:/ {t=$2} /^MemAvailable:/ {a=$2} END{if(t>0)printf "%.1f",(t-a)/t*100;else print 0}' /proc/meminfo)"

echo "===== FBL VERIFICATION ====="
echo "Service: $SERVICE"
echo "Service state: $active"
echo "CPU now: $cpu%"
echo "RAM now: $ram%"
echo "Before CPU: ${BEFORE_CPU:-unknown}%"
echo "Before RAM: ${BEFORE_RAM:-unknown}%"

if [ "$active" = "ACTIVE" ]; then
  echo "VERIFICATION: SERVICE_ACTIVE"
  exit 0
else
  echo "VERIFICATION: FAILED"
  exit 20
fi
