# Framework Block Ledger (FBL)

## Project Description

Framework Block Ledger (FBL) is a **Linux system monitoring, diagnostics, and fault management platform** that observes host health in real time while keeping a human operator in control of all state-changing actions.

FBL models six hardware components as **Blocks**: **CPU**, **GPU**, **RAM**, **Storage (Disk)**, **Network/NIC**, and **PCIe/I/O**. Using transparent statistical and rule-based logic (thresholds, ordinary least squares, Pearson correlation), it provides:

- **Counter-based health scores & Active Fault Log**
- **Root-cause analysis (RCA)** and **stress-source attribution** (process vs. infrastructure)
- **Threshold-crossing forecasts (OLS)** and **exposure-hour aging scores**
- **Allowlisted, confirmation-gated recovery** (plus automatic NIC healing)
- **Incident diagnostics (`fbl-diagnostic`)** and **17 on-demand utility checks**
- **180-day SQLite history** with browser-rendered **PDF, DOCX, CSV, and JSON reports**
- **Telemetry-aware Chat Assistant** (read-only explanation via third-party LLM API)
- **Synthetic fault injection** for RAM, Disk, NIC, and I/O

The system consists of a **Linux host telemetry backend (`LinuxFiles` / Python-Flask)** and a **React/Vite frontend (`FBL`)**.

---

# College Name

**RV University**

# Total number of months

**4 months**

# Project Start Date

**4 April 2026**

# Nokia Mentor

**Varun Gupta**

# Nokia UC Point of contact

**Varun Gupta**

# College Mentor

**Dr. Vidya MJ**

# Students

- Ayush J Shetty
- Avanish L Gowda
- Bhavana Baalebail
- H J Vrishank

---

# Publication

> **Framework Block Ledger: Explainable Hardware Monitoring and Approval-Gated Recovery**  
> Avanish L Gowda, Ayush J Shetty, Bhavana Baalebail, H J Vrishank, Vidya M J, Varun Gupta  
> RV University, Bengaluru, India, and Nokia

Evaluated on an Intel Core i7-14700 workstation with an NVIDIA GeForce RTX 4060 GPU.

---

# Users Guide

## Installation & Startup

### Requirements

- **Observed Host:** Linux system (Ubuntu) with Python 3 (`flask`, `flask-cors`, `psutil`)
- **Frontend Machine:** Node.js and npm
- **Optional Hardware Tools:** `nvidia-smi`, `smartctl`, `nvme-cli`, `ethtool`, `lspci`, `dmidecode`, `ipmitool`, `nethogs`, `sensors` (missing tools report metrics as **unavailable**)

### 1. Linux Host Setup (`LinuxFiles`)

Place the **`LinuxFiles`** directory on the target Linux host being monitored:

```bash
git clone [https://github.com/university-connect/framework-block-ledger.git](https://github.com/university-connect/framework-block-ledger.git)
cd framework-block-ledger/LinuxFiles

```

Configure your third-party LLM API key inside **`start_fbl_main.sh`** (do not commit API keys to GitHub), then start the monitoring backend on **port 5000**:

```bash
chmod +x start_fbl_main.sh
./start_fbl_main.sh

```

> **Note:** Root privileges are required for certain recovery actions; otherwise, the backend returns a permission error without altering system permissions.

### 2. Frontend Setup (`FBL`)

On the client/dashboard machine, pull the **`FBL`** frontend files, configure the Linux host address in `.env`, and start the Vite dev server on **port 5173**:

```bash
cd framework-block-ledger/FBL
npm install
echo "VITE_LINUX_SERVER=http://<linux-server>:5000" > .env
npm run dev

```

---

# Usage

1. Open the FBL dashboard (`http://localhost:5173`) and log in as a **User** or **Team leader**.
2. Metrics refresh every **5 seconds**; hardware inventory and link health refresh every **30 seconds**.
3. Threshold crossings immediately create entries in the **Active Fault Log**.
4. Team leaders inspect fault details, root-cause evidence, and stress-source attribution.
5. Select a recommended recovery action and confirm at its required **Confirmation Level (1–3)**.
6. The backend validates the allowlist and target, executes the action, logs it to `recovery_history.jsonl` and SQLite, and clears the fault once telemetry normalizes.

---

# Roles

| Role | Access |
| --- | --- |
| **User** | Dashboard, Connectivity, Reports |
| **Team leader** | All User tabs + Fault Detection, Recovery, Utilities, Chat Assistant |

> **Note:** Role checks are enforced in the browser only; server-side authentication is planned for production.

---

# Configuration

* **Frontend (`FBL/.env`):** Set `VITE_LINUX_SERVER=http://<linux-server>:5000`.
* **Backend (`LinuxFiles/start_fbl_main.sh`):** Set the third-party LLM API key and model environment variables inside `start_fbl_main.sh` for `fbl_chatbot.py`.
* **Tuning Values:** Thresholds, polling intervals, and forecast parameters are configured in the source code.

---

# System Monitoring

FBL reads `/proc`, `/sys`, kernel logs, and Linux utilities across six Blocks:

* **CPU:** Utilization, temperature, load average, machine-check errors.
* **GPU:** Utilization, temperature, VRAM, power draw/limit, processes, XID events via `nvidia-smi` (`get_gpu_inventory_and_metrics()`).
* **RAM:** Memory utilization, swap utilization, ECC errors.
* **Storage (Disk):** Filesystem capacity, SMART attributes, NVMe health/wear, disk errors.
* **Network / NIC:** Link state, utilization, RX/TX errors, connectivity, per-process traffic.
* **PCIe / I/O:** Busy percentage, queue depth, latency, throughput, PCIe AER errors, USB reset counters.

---

# Fault Detection & Health Score

* **Single-Sample Threshold Detection:** Crossing a threshold on any 5 s poll cycle raises a **Warning** or **Critical** fault immediately without multi-sample persistence.
* **Counter-Based Health Score:**

```text
S = max(0, 100 − 10·Nc − 3·Nw)

```

where `Nc` = critical alerts and `Nw` = warning alerts (plus warnings for NVMe wear > 80% or battery ≤ 5% discharging).

---

# Thresholds

| Resource | Metric | Warning | Critical |
| --- | --- | --- | --- |
| **CPU** | Utilization / Temp | 80% / 75°C | 90% / 85°C |
| **GPU** | Utilization / Temp | 80% / 80°C | 90% / 90°C |
| **GPU** | VRAM / Power | 90% / ≥95% limit | — |
| **RAM** | Usage / Swap | 80% / 50% | 90% / 80% |
| **Disk** | Capacity | 80% | 90% |
| **I/O** | Busy † / Queue Depth † | 25% / 4 | 50% / 12 |
| **I/O** | Latency / Throughput | 20 ms / 50 MB/s | 100 ms / 150 MB/s |
| **NIC** | Utilization † / Errors | 10% / >100 | 20% / — |

† *Demo thresholds used for lab testing; production values (`NIC: 70%/80%`, `I/O busy: ~70%/80%`, `Queue: ~16/32`) are preserved in code.*

---

# Root Cause Analysis & Stress Attribution

* **Coded RCA:** Combines live telemetry, temperatures, SMART data, and top resource-consuming processes to identify what failed, why, and how to recover.
* **Stress-Source Attribution:** Labels incidents as **process-originated**, **infrastructure-originated**, **mixed**, or **insufficient evidence** using a weighted infrastructure load score (CPU `0.30`, RAM `0.20`, GPU `0.15`, Disk `0.15`, NIC `0.10`, Thermal `0.10`) and Pearson correlation ($n \ge 6$ samples; co-movement only).

---

# Self-Healing & Recovery

The frontend never sends raw shell commands. `POST /recovery/execute` enforces a 31-action allowlist (`RECOVERY_ACTIONS`), target validation (PID, interface, PCI slot), and tiered confirmations:

| Level | Permitted Actions |
| --- | --- |
| **Level 1** | Renice, resume process, drop caches, clean `/tmp`, vacuum journal |
| **Level 2** | Pause process, restart service/interface, renew DHCP |
| **Level 3** | Terminate/kill process, reload driver, GPU reset, PCIe bus rescan |

* **Automatic NIC Healing (`evaluate_and_heal_nic()`):** Automatically mitigates down links, missing IPs, TX timeouts, or NIC errors by throttling top traffic processes and escalating through interface/DHCP/NetworkManager restarts and driver reload.

---

# Incident Analysis & Utilities

* **Incident Diagnostics (`fbl-diagnostic`):** Runs `analyze`, `health`, `rca`, `forensic`, `stall`, and `pid500` checks asynchronously (`queued → running → completed/failed/timed out`) and stores HTML reports in SQLite. Never triggers state-changing recovery.
* **17 On-Demand Utilities:** Read-only JSON checks across **System** (uptime, disk, large files, thermals, reboots), **Network** (ping, packet loss, TCP probe, traceroute, firewall), **Security** (failed logins, SSH sessions, SSL certs), **Inventory** (packages, users), and **Operations** (backups, broadcast).

---

# Predictive Maintenance & Aging Analysis

* **Threshold-Crossing Forecast (OLS):** Browser-side linear regression (`predictiveMaintenance.js`) over a 6-hour SQLite window (min 8 points over 15 min) flags `HIGH`, `WARNING`, `WATCH`, or `NORMAL` risks with High/Medium/Low $R^2$ confidence.
* **Exposure-Hour Aging (`fbl_aging.py`):** Weighted score across Operating Hours (`0.40`, ref `40,000 h`), Workload Hours (`0.30`, ref `10,000 h`), and Thermal Hours (`0.30`, ref `2,000 h`) categorized from `LOW` (< 20) to `CRITICAL` (≥ 80). Measures cumulative exposure, not remaining useful life.

---

# Chat Assistant, Reports & Synthetic Demo

* **Chat Assistant (`fbl_chatbot.py`):** Grounded in cached telemetry + 16 conversation turns via `POST /api/chatbot/message`. Cannot modify the host.
* **Historical Reports:** 180-day SQLite retention exported in-browser as **PDF, DOCX, CSV, or JSON**.
* **Synthetic Demo:** `/demo/<component>/<severity>` ramps **RAM, Disk, NIC, or I/O** to warning/critical levels over 60 s without stressing hardware (CPU and GPU remain real). Experimental `digital_twin*.py` modules are included for future simulation work.

---

# Architecture & Key APIs

```text
Linux Host (LinuxFiles: start_fbl_main.sh -> CM.py + SQLite)
                         ▲
                         │ HTTP Polling (5s / 30s) & REST API
                         ▼
Client Dashboard (FBL: React/Vite on :5173)

```

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/metrics`, `/inventory`, `/link_health` | `GET` | Live telemetry, hardware inventory, and link health |
| `/recovery/process_candidates` | `GET` | High-resource target processes |
| `/recovery/execute` | `POST` | Execute allowlisted, confirmation-gated recovery |
| `/api/chatbot/message`, `/api/chatbot/reset` | `POST` | Telemetry-grounded LLM chat |
| `/demo/<component>/<severity>` | `Various` | Trigger 60 s synthetic fault ramp |

---

# Troubleshooting

| Problem | Cause | Solution |
| --- | --- | --- |
| Dashboard cannot connect | Backend stopped or wrong URL | Run `./start_fbl_main.sh` on Linux host; verify `VITE_LINUX_SERVER` |
| GPU metrics unavailable | Missing drivers/`nvidia-smi` | Install NVIDIA drivers and verify `nvidia-smi` |
| Recovery returns HTTP 400 | Wrong confirmation level or invalid target | Match required level (1–3) and verify PID/interface/PCI slot |
| Root recovery fails | Insufficient backend privileges | Run backend with elevated privileges |
| Chat assistant error | Missing/invalid API key | Check API key inside `start_fbl_main.sh` and restart |
| Forecasts/Aging unavailable | Insufficient history/warm-up | Wait > 300 s for aging; ≥ 15 min (8 samples) for forecasts |

---

# Project Status & Limitations

* **Working:** 6-block telemetry, single-sample fault detection, RCA & stress attribution, 31-action allowlisted recovery, auto-NIC healing, `fbl-diagnostic`, 17 utilities, OLS forecasts, aging scores, 180-day reports, LLM chat, and synthetic demos.
* **Limitations & Future Work:** Browser-only role checks (needs server-side auth), single-host scope, no multi-sample persistence, HTTP polling only (WebSocket is a stub), experimental Digital Twin integration, and multi-host alerting.

---

# How to Contribute

1. Create a feature branch and apply changes in `LinuxFiles` (backend) or `FBL` (frontend).
2. Configure the API key in `start_fbl_main.sh` and run `./start_fbl_main.sh` on the Linux host.
3. Run `npm install` and `npm run dev` in `FBL`, test monitoring/recovery/unit tests, and submit a pull request.

---

# License

Licensed under the **BSD-3-Clause** license. See [LICENSE](https://github.com/university-connect/framework-block-ledger/blob/main/LICENSE) (`SPDX-License-Identifier: BSD-3-Clause`).

```

```
