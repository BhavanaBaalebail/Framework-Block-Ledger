#!/usr/bin/env bash
set -u
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/fbl.conf"

mem_total_kb="$(awk '/^MemTotal:/ {print $2}' /proc/meminfo)"
mem_avail_kb="$(awk '/^MemAvailable:/ {print $2}' /proc/meminfo)"
swap_total_kb="$(awk '/^SwapTotal:/ {print $2}' /proc/meminfo)"
swap_free_kb="$(awk '/^SwapFree:/ {print $2}' /proc/meminfo)"

ram_used_pct="$(awk -v t="$mem_total_kb" -v a="$mem_avail_kb" 'BEGIN{if(t>0) printf "%.1f",(t-a)/t*100; else print 0}')"
swap_used_pct="$(awk -v t="$swap_total_kb" -v f="$swap_free_kb" 'BEGIN{if(t>0) printf "%.1f",(t-f)/t*100; else print 0}')"

topline="$(ps -eo pid=,%mem=,rss=,comm= --sort=-%mem | head -1)"
pid="$(awk '{print $1}' <<< "$topline")"
topmem="$(awk '{print $2}' <<< "$topline")"
rss_kb="$(awk '{print $3}' <<< "$topline")"
cmd="$(awk '{$1="";$2="";$3="";sub(/^  */, "");print}' <<< "$topline")"

status="NORMAL"
reason="below_threshold"

if awk -v r="$ram_used_pct" -v x="$RAM_CRITICAL" 'BEGIN{exit !(r>=x)}'; then
  status="CRITICAL"
  reason="ram_above_critical"
elif awk -v r="$ram_used_pct" -v x="$RAM_WARNING" 'BEGIN{exit !(r>=x)}'; then
  status="WARNING"
  reason="ram_above_warning"
fi

if awk -v s="$swap_used_pct" -v x="$SWAP_BLOCK_AUTOHEAL" 'BEGIN{exit !(s>=x)}'; then
  reason="${reason}_high_swap"
fi

printf '%s|%s|%s|%s|%s|%s|%s\n' "$status" "$ram_used_pct" "$swap_used_pct" "${pid:-0}" "${cmd:-unknown}" "${rss_kb:-0}" "$reason"
