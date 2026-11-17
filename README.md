# Framework Block Ledger (FBL)

## Project Description

Framework Block Ledger (FBL) is a **Linux system monitoring, diagnostics and fault management platform** that monitors the health and performance of a machine in real time and keeps a human operator in control of every state-changing action.

FBL treats six major hardware components as individual **Blocks** and gives a unified view of their health, performance and connectivity:

* CPU
* GPU
* RAM
* Storage (Disk)
* Network / NIC
* PCIe / I/O

FBL collects live system information, stores it in a local history, and turns raw readings into:

* **Health scores and faults** – counter-based health score and threshold-based faults shown in the **Active Fault Log**
* **Root-cause information** – supporting evidence, likely root cause and recommended recovery actions for each fault
* **Forecasts** – statistical estimates of when a metric may cross its warning or critical threshold
* **Aging analysis** – exposure-hour aging scores per component
* **Stress-source attribution** – whether resource pressure is process-originated or infrastructure-originated
* **Controlled recovery** – allowlisted, confirmation-gated and fully audited recovery actions, plus one automatic network-interface healing routine
* **Incident diagnostics and on-demand utilities** – diagnostic scripts and 17 system, network, security, inventory and operations checks
* **Historical reports** – PDF, DOCX, CSV and JSON reports from a 180-day SQLite history
* **Chat assistant** – a telemetry-aware assistant, backed by a third-party language-model API, that explains system state (it cannot change the host)

FBL deliberately uses **transparent, rule-based and statistical methods** (threshold rules, ordinary least squares, correlation) rather than trained machine-learning models, so every number shown to an operator can be traced back to its inputs.

For demonstrations and testing, the project supports **synthetic fault generation** for RAM, Disk, NIC and I/O. This allows faults to be demonstrated without intentionally overloading the real hardware.

The project consists mainly of a **React frontend** and a **Python/Flask backend**.

---

# College Name

**RV University**

# Total number of months

**4 months**

# Project Start Date

**4 April**

# Nokia Mentor

**Varun Gupta & Vaibhav Hole**

# Nokia UC Point of contact

**[Nokia UC Point of Contact]**

# College Mentor

**Dr. Sathya D**

# Students

* Ayush J Shetty
* Avanish L Gowda
* Bhavana Baalebail
* H J Vrishank

---

# Publication

This project is described in the paper:

> **Framework Block Ledger: Explainable Hardware Monitoring and Approval-Gated Recovery**
> Avanish L Gowda, Ayush J Shetty, Bhavana Baalebail, H J Vrishank, Vidya M J, Varun Gupta
> RV University, Bengaluru, India, and Nokia

The paper describes the architecture, analytical models, recovery safeguards and a live deployment on an Intel Core i7-14700 workstation with an NVIDIA GeForce RTX 4060 GPU.

---

# Users Guide

## Installation

FBL consists of a React frontend and a Python/Flask backend.

### Requirements

The project requires:

* Linux system (developed and tested on Ubuntu)
* Python 3
* Node.js and npm
* Required Python packages
* Required npm packages
* NVIDIA drivers and `nvidia-smi` for detailed NVIDIA GPU metrics
* Optional Linux tools used for richer telemetry: `smartctl`, `nvme-cli`, `ethtool`, `lspci`, `dmidecode`, `ipmitool`, `nethogs`, `sensors`

If a tool is missing, FBL reports the affected reading as **unavailable** rather than as zero.

### Clone the Project

```bash
git clone <repository-url>
cd framework-block-ledger
```

### Backend Setup

Create a Python virtual environment:

```bash
python3 -m venv venv
```

Activate the virtual environment:

```bash
source venv/bin/activate
```

Install the Python dependencies:

```bash
pip install -r requirements.txt
```

If the repository does not contain a `requirements.txt` yet, install the core packages directly:

```bash
pip install flask flask-cors psutil
```

The optional chat assistant additionally needs the client library for the language-model service it is configured to use (see **Chat Assistant** below).

Start the monitoring server:

```bash
python3 CM.py
```

The Python/Flask backend runs on **port 5000**.

On start-up the backend initializes the SQLite database, performs one full collection, starts a background polling thread and serves the REST API. Some recovery actions need elevated privileges; if they are not available, the backend returns a permission error and does not modify system permissions.

### Frontend Setup

Install the frontend dependencies:

```bash
npm install
```

Configure the Linux monitoring server using:

```text
VITE_LINUX_SERVER
```

Example:

```text
VITE_LINUX_SERVER=http://<linux-server>:5000
```

Start the React/Vite application using the project's configured npm development command (typically `npm run dev`). A production build can also be served instead of the Vite development server.

The frontend connects to the Python backend and displays live system information. The Vite development server runs on **port 5173**.

---

# Usage

After starting the backend and frontend:

1. Open the FBL web dashboard.
2. Log in as an ordinary **user** or as a **team leader** (see **Roles**).
3. The frontend connects to the Linux monitoring server.
4. The Python backend collects system telemetry.
5. The dashboard displays the current system health.
6. Performance metrics are refreshed every **5 seconds**; hardware inventory and link health every **30 seconds**.
7. When a monitored value crosses a threshold, a fault is generated.
8. The fault appears in the **Active Fault Log**.
9. The team leader can open the fault to view its details and root-cause information.
10. Recommended recovery actions are displayed.
11. The user confirms the recovery action at the required confirmation level.
12. The backend validates the target and executes the allowlisted recovery action on the Linux machine.
13. The outcome is written to the audit log, and the system checks the telemetry again.
14. When the abnormal condition is resolved, the fault is removed from the active fault list.

---

# Roles

FBL has two access levels in the console:

| Role | Access |
| ---- | ------ |
| **User** | Dashboard, Connectivity, Reports |
| **Team leader** | Everything above, plus Fault Detection, Recovery, Utilities and the Chat Assistant |

> **Note:** role checks are currently enforced **in the browser only**. The backend routes do not perform separate authorization. Server-side authentication and authorization are required before production use (see **Known Limitations**).

---

# Configuration

## Frontend Configuration

The frontend uses:

```text
VITE_LINUX_SERVER
```

to identify the Linux monitoring server.

Example:

```text
VITE_LINUX_SERVER=http://<linux-server>:5000
```

Do not commit private IP addresses or sensitive configuration values to GitHub.

## Chat Assistant Configuration

The chat assistant calls a third-party language-model API. The API key and model name are read from **environment variables** when the backend starts (see `fbl_chatbot.py` for the exact variable names). Never commit API keys to GitHub.

If no key is configured, the library is missing, or the key is rejected, the assistant returns an explanatory message instead of failing.

## Tuning Values

Thresholds, polling intervals, command timeouts and forecast parameters are currently defined in the source code rather than through a settings screen. See **Thresholds** and **Key Configuration Parameters** below.

---

# System Monitoring

FBL collects live information from the Linux machine using the `/proc` and `/sys` file systems and standard host tools. Error evidence includes PCIe AER counters, SMART attributes, ECC counters and GPU XID events. CPU utilization, network rates and disk rates are computed by comparing successive polling cycles.

## CPU

The system monitors:

* CPU utilization
* CPU temperature
* Load average
* Machine-check errors

CPU metrics are collected from Linux system information and monitoring utilities.

---

## GPU

GPU information is collected using `nvidia-smi` when available.

The system can monitor:

* GPU utilization
* GPU temperature
* GPU memory utilization
* GPU memory usage
* Power consumption
* Power limit
* GPU processes
* GPU XID events

The main GPU collection logic is implemented through:

```text
get_gpu_inventory_and_metrics()
```

When `nvidia-smi` is available, detailed live GPU values are collected.

If it is unavailable, the system can detect the GPU through available hardware information, but detailed live GPU metrics may not be available.

---

## RAM

The system monitors:

* Memory utilization
* Swap utilization
* ECC errors

---

## Storage (Disk)

The system monitors:

* Filesystem capacity
* Disk performance
* SMART information
* NVMe health
* Disk errors
* Wear information

---

## Network / NIC

The system monitors:

* Network link status
* Network utilization
* RX/TX errors
* Network connectivity
* Per-process network traffic

---

## PCIe / I/O

The system monitors:

* Disk busy percentage
* Queue depth
* Latency
* Throughput
* PCIe link state and AER errors
* USB reset-event counters (I/O-controller warnings)

---

## Kernel Events

FBL also reads the kernel event log and categorizes events to support diagnosis of system-level problems.

---

# Fault Detection

FBL uses **threshold-based fault detection** on top of a **counter-based health score**.

The basic flow is:

```text
Linux System
     ↓
Telemetry Collection
     ↓
Metric Processing
     ↓
Threshold Check
     ↓
Fault Generation
     ↓
Active Fault Log
     ↓
Root Cause / Recovery
```

When a metric crosses its configured threshold, FBL creates a fault.

The current implementation does **not require multiple consecutive abnormal samples** before creating a threshold fault.

Therefore, one polling cycle above the threshold can create a fault.

## Counter-Based Health Score

The backend health score is computed only from hardware error counters (not from free-text command output):

```text
S = max(0, 100 − 10·Nc − 3·Nw)
```

where `Nc` is the number of critical alerts and `Nw` the number of warning alerts. The overall status is **Critical** if any critical alert exists, **Warning** if only warnings exist, and **Healthy** otherwise. Additional warnings are raised for NVMe wear above 80% and for a battery at or below 5% that is not charging.

A separate **functional-block ledger** records diagnostic information for each Block for operator reference. It does not change the health score.

---

# Thresholds

The main thresholds used by FBL are:

| Resource | Metric         |             Warning | Critical |
| -------- | -------------- | ------------------: | -------: |
| CPU      | Utilization    |                 80% |      90% |
| CPU      | Temperature    |                75°C |     85°C |
| GPU      | Utilization    |                 80% |      90% |
| GPU      | Temperature    |                80°C |     90°C |
| GPU      | VRAM           |                 90% |        — |
| GPU      | Power          | ≥95% of power limit |        — |
| RAM      | Usage          |                 80% |      90% |
| RAM      | Swap           |                 50% |      80% |
| Disk     | Capacity       |                 80% |      90% |
| I/O      | Busy †         |                 25% |      50% |
| I/O      | Queue Depth †  |                   4 |       12 |
| I/O      | Latency        |               20 ms |   100 ms |
| I/O      | Throughput     |             50 MB/s | 150 MB/s |
| NIC      | Utilization †  |                 10% |      20% |
| NIC      | Error Counters |                >100 |        — |

† **Demonstration values.** The production values recorded in the source code are:

| Metric | Production Warning | Production Critical |
| ------ | -----------------: | ------------------: |
| NIC utilization | 70% | 80% |
| I/O busy time | ≈70% | ≈80% |
| I/O queue depth | ≈16 | ≈32 |

**Why demonstration values are used:** the laboratory workstation is a recently commissioned, high-specification machine, so driving its network and storage subsystems to production-level sustained load was not practical during testing. The NIC and I/O thresholds were therefore lowered so that warning and critical states could be triggered on demand, allowing the full detection, alerting and recovery workflow to be demonstrated. The production values are kept in the code and can be adopted when FBL is deployed on a production host.

A threshold represents the limit at which a metric changes from a healthy condition to a warning or critical condition.

The current thresholds are primarily defined in the source code rather than through a user settings interface.

---

# Fault Generation

The fault-generation flow is:

```text
Metric becomes abnormal
        ↓
Threshold is checked
        ↓
Threshold crossed
        ↓
Fault object created
        ↓
Fault added to Active Fault Log
```

Faults can contain:

* Fault ID
* Component
* Metric
* Current value
* Threshold
* Severity
* Description
* Timestamp
* Status

The severity is normally either:

* **Warning**
* **Critical**

The fault is generated during the next frontend telemetry polling cycle after the abnormal value is detected. Team leaders can additionally be notified by e-mail (SMTP) when a fault changes severity, if SMTP is configured.

---

# Fault Persistence

The current threshold fault system does **not** wait for a fault condition to remain abnormal for multiple samples.

For example:

```text
CPU = 95%
     ↓
Threshold crossed
     ↓
Fault generated
```

A short spike can therefore generate a fault.

SQLite maintains historical information such as `first_seen_at` and `last_seen_at` for health-summary alerts, but this is not currently used as a multi-sample persistence requirement for threshold faults.

---

# Active Fault Log

The **Active Fault Log** displays currently detected faults.

It provides information such as:

* Fault severity
* Component
* Description
* Current condition
* Timestamp
* Status

The user can select a fault to open its detailed view.

The detailed view can provide:

* Current telemetry
* Root-cause information
* Supporting evidence
* Stress-source analysis (process-originated vs infrastructure-originated)
* Recovery recommendations
* Available recovery actions

When the abnormal condition is no longer present, the fault is removed from the live active fault list.

---

# GPU Fault Detection

GPU faults are detected using live GPU telemetry.

GPU utilization is primarily obtained from:

```text
nvidia-smi
```

The GPU fault flow is:

```text
GPU Load
   ↓
GPU Telemetry
   ↓
Threshold Check
   ↓
GPU Fault
   ↓
Active Fault Log
   ↓
RCA + Recovery
```

Current GPU thresholds include:

* Utilization Warning: **80%**
* Utilization Critical: **90%**
* Temperature Warning: **80°C**
* Temperature Critical: **90°C**
* VRAM Warning: **90%**
* Power Warning: **95% of power limit**

GPU threshold faults do not require multiple consecutive samples.

When GPU utilization or temperature returns to a healthy level, the corresponding active fault can clear during the next telemetry update.

**Example from the live session:** running the `glmark2` benchmark drove GPU utilization to 100% and raised a critical fault. The root-cause view identified `glmark2` as the dominant consumer (66% of compute), and stress-source analysis labeled the event **process-originated** (process stress 57.8/100 vs infrastructure stress 24.1/100, process–GPU correlation 0.965) while GPU temperature stayed at 43–44 °C.

---

# Process Monitoring and Recovery

FBL does not currently implement a dedicated **process-down/service-down fault detector**.

Processes are primarily used for:

* Identifying high resource consumers
* Providing recovery candidates
* Supporting recovery actions

For example, when CPU or GPU usage is high, FBL can identify processes consuming resources and recommend recovery actions.

The recovery flow is:

```text
High Resource Usage
        ↓
Resource Fault
        ↓
Top Resource-Using Processes
        ↓
Recovery Recommendation
        ↓
Operator Confirmation
        ↓
Process Action
        ↓
Metric Verification
        ↓
Fault Cleared
```

Killing a random process without an associated resource fault does not create a separate process-down fault.

---

# Root Cause Analysis

FBL provides root-cause information using available live telemetry.

The system can use information such as:

* Current resource utilization
* Temperature
* Top resource-consuming processes
* Disk/SMART information
* Other available health information

The RCA system uses **coded logic/templates combined with live values**.

It is not a machine-learning-based RCA system.

The purpose is to answer:

1. What is wrong?
2. Why is it likely happening?
3. What resource or component is affected?
4. What action can be taken?

## Stress-Source Attribution

After an incident diagnostic is parsed, FBL labels the stress source as **process-originated**, **infrastructure-originated**, **mixed** or **insufficient evidence**.

* An *infrastructure score* is a weighted sum of load-band scores for CPU (0.30), RAM (0.20), GPU (0.15), disk (0.15), network (0.10) and thermal state (0.10).
* **Pearson correlation** between paired series is used only when at least six paired samples are available (weak ≥ 0.30, strong ≥ 0.70).
* The analysis indicates **co-movement, not causation**.

---

# Self-Healing / Recovery

FBL provides operator-confirmed recovery actions.

The recovery flow is:

```text
Fault Detected
      ↓
Root Cause Analysis
      ↓
Recovery Recommendation
      ↓
Operator Confirmation
      ↓
POST /recovery/execute
      ↓
Gate check (allowlist + confirmation level)
      ↓
Target validation (PID / interface / PCI slot)
      ↓
Linux Recovery Action
      ↓
Audit log (JSONL + SQLite)
      ↓
Telemetry Verification
      ↓
Fault Cleared
```

## Allowlist and Confirmation Levels

The browser **never sends a shell command**. A recovery request names an action key, its parameters and a confirmation object, and the backend accepts only keys present in its `RECOVERY_ACTIONS` allowlist (31 actions across CPU, GPU, RAM, disk, NIC and PCIe). A request whose confirmation level does not match the action, or whose target is invalid, is rejected with **HTTP 400**.

| Safeguard | Implementation |
| --------- | -------------- |
| Allowlist | Only predefined recovery actions are accepted |
| Level 1 | Renice, resume, drop caches, clean temporary files, vacuum journal |
| Level 2 | Pause, service restart, interface restart, DHCP renewal |
| Level 3 | Terminate, kill, driver reload, GPU reset, PCIe rescan |
| Target validation | Process ID, network interface and PCI-slot checks |
| Audit logging | Recovery requests and outcomes stored in `recovery_history.jsonl` and SQLite |

Actions available by category include:

| Category | Examples |
| -------- | -------- |
| CPU | Renice, pause/resume process, terminate/kill process, restart service |
| GPU | Pause/resume/terminate GPU process, restart persistence daemon, GPU reset |
| RAM | Pause/terminate process, restart service, drop caches |
| Disk | Clean temporary files, vacuum journal, identify large directories, pause/resume/terminate process |
| NIC | Pause/resume/terminate/kill process, restart interface, renew DHCP, restart NetworkManager, reload driver |
| PCIe | Rescan bus, reload driver |

Actions that need root (for example dropping caches, restarting a service, reloading a driver or rescanning the PCI bus) return a **permission error** instead of changing system permissions. A GPU reset additionally requires an NVIDIA GPU with no active clients.

The recovery path is **allowlist-based by design**: any action that is not explicitly permitted is refused.

## Automatic Network-Interface Healing

In addition to operator-confirmed recovery, FBL includes **one automatic routine for network interfaces** (`evaluate_and_heal_nic()` in `CM.py`). It triggers when:

* the link is not up,
* the kernel log reports a watchdog or transmit-timeout event,
* the interface has lost its IP address, or
* utilization or error counters indicate a NIC fault.

The routine first attempts to pause or terminate the dominant traffic-generating process, then escalates through interface restart, DHCP renewal, NetworkManager restart and, if kernel warnings persist, driver reload. After a settling period it collects telemetry again to assess the result.

---

# Incident Analysis and Diagnostics

FBL provides diagnostic utilities for investigating system faults:

* `analyze`
* `health`
* `rca`
* `forensic`
* `stall`
* `pid500` (process-specific checks)

The utilities execute supporting diagnostic shell scripts and track their execution states: **queued → running → completed / failed / timed out**. Results, including the stress-source label and an HTML report, are stored in SQLite. HTML reports are served only from `/tmp` or a configured output directory, which blocks path traversal.

**Incident analysis never starts recovery.** Diagnosis gathers evidence; state-changing recovery requires its own operator confirmation.

The diagnostic service is also available from the command line as:

```bash
fbl-diagnostic
```

---

# On-Demand Utilities

Team leaders can run **17 on-demand utility checks** from the console, organized into five categories:

| Category | Checks |
| -------- | ------ |
| **System** | Uptime, disk usage, large-file scan, temperature and fan status, reboot history |
| **Network** | Ping, packet loss, TCP port probe, traceroute, firewall status |
| **Security** | Failed login attempts, active SSH sessions, SSL certificate validity |
| **Inventory** | Installed software, user accounts |
| **Operations** | Backup-tool detection, broadcast message |

Each utility runs with a bounded timeout and returns structured JSON to the dashboard. The checks are **read-only**, except for the broadcast message. The large-file scan is limited to approved paths.

---

# Predictive Maintenance (Threshold-Crossing Forecast)

FBL uses **ordinary least squares (OLS) regression** to estimate when a metric may reach its configured warning or critical threshold if its recent trend continues.

* **Where it runs:** in the browser, over the history stored in SQLite (`src/services/predictiveMaintenance.js`).
* **Metrics covered:** CPU utilization, CPU temperature, GPU utilization, GPU temperature, RAM utilization, disk capacity for `/` and `/tmp`, and I/O busy time.
* **Window and minimum data:** default 6 h window; at least 8 samples spanning at least 15 minutes.
* **Noise guard:** a forecast is produced only if the slope exceeds a metric-specific minimum per hour (0.5 for CPU, GPU and I/O utilization, 0.15 for temperatures, 0.3 for RAM, 0.05 for disk capacity).
* **Confidence:** High when R² ≥ 0.65 and n ≥ 20; Medium when R² ≥ 0.4 and n ≥ 10; otherwise Low. Oscillating series are always Low.
* **Risk labels:** `HIGH`, `WARNING`, `WATCH`, `NORMAL`.
* **Display:** status badges and trend charts with warning and critical reference lines on the dashboard.

These forecasts estimate **possible threshold crossings** from recent trends. They do **not** predict hardware failure or remaining useful life. If not enough history exists yet, forecasts are shown as unavailable.

---

# Aging Analysis (Exposure-Hour Score)

FBL accumulates real poll time into three exposure factors per component:

| Factor | Weight | Reference |
| ------ | -----: | --------: |
| Operating hours | 0.40 | 40,000 h |
| Workload hours (above a utilization threshold) | 0.30 | 10,000 h |
| Thermal hours (above a temperature threshold) | 0.30 | 2,000 h |

Each factor is normalized as `e = clamp(100·h/H, 0, 100)`, and the component score is the weighted mean over the factors that are available. Missing factors (for example thermal for RAM, disk and NIC) are **omitted, not treated as zero**.

* **Components:** device, CPU, GPU, RAM, disk and NIC.
* **Bands:** LOW (<20), MODERATE (<40), ELEVATED (<60), HIGH (<80), CRITICAL (≥80).
* **Safeguards:** scores are withheld for the first 300 s of observation; poll gaps longer than 120 s add no exposure; disk operating hours adopt SMART power-on hours when larger.
* The score uses real telemetry only and does **not** alter the forecasts.

The score measures **accumulated exposure**, not remaining useful life.

---

# Chat Assistant

Team leaders have a chat assistant that answers questions about the monitored host.

* **Backend:** `fbl_chatbot.py`, using a third-party language-model API (key from environment variables).
* **Input to the assistant:** a compact summary of the latest cached telemetry (CPU, RAM, GPU, disk, network, link health and component status) and up to **16 turns** of conversation history.
* **Rules:** the assistant must use only live telemetry, must not invent values, must not claim a fault is recovered without telemetry evidence, and directs operators to the console's recovery controls.
* **Limits:** it **cannot** modify the host or execute recovery actions.
* **Endpoints:** `POST /api/chatbot/message` and `/api/chatbot/reset`.
* **Quick prompts in the console:** summarize current health, which component is unhealthy, which component to check first, what changed, and whether an issue is real hardware or a synthetic demo.

---

# Reports and Historical Data

* Every poll cycle is stored in **SQLite** (and `inventory.json`) together with fault events, recovery executions, utility activity, incident-analysis runs and aging state.
* Records older than **180 days** are pruned (at most once per hour).
* Report queries aggregate samples into buckets that widen with the requested range (from 30 s for short windows up to one day for a six-month report) and return a coverage figure for the fraction of the window that holds samples.
* The console renders reports as **PDF, DOCX, CSV or JSON** entirely in the browser.

Example from the live session: a last-hour report retrieved 103 raw samples, aggregated them into 17 report points and produced a 13-page PDF.

---

# Synthetic / Demo Monitoring

FBL supports synthetic monitoring for demonstrations and testing.

Synthetic fault generation is available for:

* RAM
* Disk
* NIC
* I/O

Through the demonstration endpoint `/demo/<component>/<severity>`, readings are ramped from healthy to the requested warning or critical values over **60 seconds**. The synthetic monitor changes the values presented to the monitoring pipeline so that warning and critical conditions can be demonstrated without intentionally stressing the real hardware.

CPU and GPU continue to use real telemetry.

The repository also contains **experimental Digital Twin modules** (`digital_twin.py`, `digital_twin_execution.py`, `digital_twin_learning.py`) that can simulate recovery outcomes without affecting real processes. They are **not connected to the active console flow** and are planned as future work.

---

# Real vs Synthetic Monitoring

| Resource | Monitoring Type       |
| -------- | --------------------- |
| CPU      | Real                  |
| GPU      | Real                  |
| RAM      | Real / Synthetic Demo |
| Disk     | Real / Synthetic Demo |
| NIC      | Real / Synthetic Demo |
| I/O      | Real / Synthetic Demo |

The project therefore operates as a combination of **real Linux monitoring and controlled synthetic demonstration data**.

---

# Dashboard

The FBL dashboard provides several main areas.

## Dashboard

Displays:

* Overall system health
* Alert information
* CPU/GPU/RAM information
* Health and load information
* Recoverable faults
* System trends
* Predictive-maintenance forecasts and aging scores

## Connectivity

Provides network/connectivity-related information. A connectivity map draws the physical links between the CPU and memory, GPU, NIC, disk and I/O controller, and colors each path (green / amber / red) to match active faults.

## Fault Detection

Provides:

* Active Fault Log
* Fault details
* Root cause
* Evidence
* Recovery recommendations
* Recovery Console

## Utilities

Provides the 17 on-demand utility checks and incident-analysis tools.

## Reports

Provides historical reporting and system information.

The frontend receives telemetry from the Flask backend using **HTTP polling** (approximately every **5 seconds**). There is no WebSocket or server-sent-events channel in the current implementation; the WebSocket path shown in the architecture diagram is a stub.

## Screenshots

Add the figures to `docs/images/` to display them here:

| Description | File |
| ----------- | ---- |
| Architecture and data flow | `docs/images/fig1_architecture.png` |
| Recovery workflow | `docs/images/fig2_recovery_flow.png` |
| Dashboard | `docs/images/fig3_dashboard.png` |
| Fault detection engine | `docs/images/fig4_faults.png` |
| Fault details and stress-source analysis | `docs/images/fig5_details.png` |
| Connectivity map | `docs/images/fig6_map.png` |

```markdown
![Architecture](docs/images/fig1_architecture.png)
```

---

# Architecture

```text
                    ┌──────────────────────┐
                    │    React Frontend    │
                    │      Dashboard       │
                    └──────────┬───────────┘
                               │
                       HTTP / REST (polling)
                               │
                    ┌──────────▼───────────┐
                    │   Python / Flask     │
                    │       CM.py          │
                    └──────────┬───────────┘
                               │
                    ┌──────────▼───────────┐
                    │ Telemetry Collection │
                    └──────────┬───────────┘
                               │
             ┌─────────────────┼─────────────────┐
             │                 │                 │
             ▼                 ▼                 ▼
            CPU               GPU              RAM
             │                 │                 │
             └─────────────────┼─────────────────┘
                               │
                    ┌──────────▼───────────┐
                    │ Storage / NIC / I/O  │
                    └──────────┬───────────┘
                               │
                    ┌──────────▼───────────┐
                    │  Threshold Detection │
                    └──────────┬───────────┘
                               │
                    ┌──────────▼───────────┐
                    │   Active Fault Log   │
                    └──────────┬───────────┘
                               │
                     ┌─────────▼─────────┐
                     │ RCA + Recovery    │
                     │ (allowlisted,     │
                     │  confirmed)       │
                     └─────────┬─────────┘
                               │
                     ┌─────────▼─────────┐
                     │ Fault Verification│
                     └───────────────────┘
```

SQLite is used for telemetry, health-summary, fault, recovery, utility, incident-analysis and aging persistence.

## Main Backend Modules

| Module | Purpose |
| ------ | ------- |
| `CM.py` | Main collector, REST API, health engine, recovery allowlist, automatic NIC healing |
| `fbl_aging.py` | Exposure-hour aging score |
| `fbl_chatbot.py` | Chat assistant routes and telemetry summary |
| `fbl_utilities.py` | 17 on-demand utility checks |
| `digital_twin*.py` | Experimental recovery simulation (not connected to the console) |
| Incident-analysis service / `fbl-diagnostic` | Diagnostic scripts, stress-source attribution, HTML reports |

## Main Frontend Pieces

| Location | Purpose |
| -------- | ------- |
| `src/App.jsx` | Login, roles, tabs |
| `src/services/predictiveMaintenance.js` | OLS forecast |
| `src/components/dashboard/` | Dashboard and predictive-maintenance panels |
| `src/components/chatbot/ChatWidget.jsx` | Chat assistant widget |
| `src/utilities/` | Utilities pages |

---

# Backend APIs

The Python backend provides telemetry, recovery, chat and demonstration APIs.

| API                            | Method  | Purpose                                                |
| ------------------------------ | ------- | ------------------------------------------------------ |
| `/metrics`                     | GET     | Current system metrics                                 |
| `/inventory`                   | GET     | System/hardware inventory                              |
| `/link_health`                 | GET     | Link and system health information                     |
| `/recovery/execute`            | POST    | Execute an approved, allowlisted recovery action       |
| `/recovery/process_candidates` | GET     | Retrieve processes that can be considered for recovery |
| `/api/chatbot/message`         | POST    | Send a message to the chat assistant                   |
| `/api/chatbot/reset`           | POST    | Reset the chat conversation                            |
| `/demo/<component>/<severity>` | Various | Generate synthetic demo conditions                     |

Utility, incident-analysis, report and aging endpoints are registered by their respective modules (for example `fbl_utilities.py`).

The frontend uses these APIs to retrieve live data and perform recovery operations.

---

# Key Configuration Parameters

| Parameter | Value |
| --------- | ----- |
| Metric poll; inventory and link health | 5 s; 30 s |
| Console refresh | 5 s |
| External command timeouts | 10 s; 30 s (long-running) |
| History retention; prune interval | 180 days; 1 h |
| Report aggregation buckets | 30 s to 1 day |
| Forecast window; minimum data | 6 h; 8 points over 15 min |
| Forecast and aging refresh | 60 s; 15 s |
| Aging warm-up; maximum counted gap | 300 s; 120 s |
| Demonstration fault ramp | 60 s |
| Chat history | 16 turns |

---

# Error Situations and Troubleshooting

| Problem                         | Possible Cause                          | Solution                                                 |
| ------------------------------- | --------------------------------------- | -------------------------------------------------------- |
| Dashboard cannot connect        | Backend is not running                  | Start `CM.py`                                            |
| Dashboard cannot connect        | Incorrect `VITE_LINUX_SERVER`           | Check the frontend environment configuration             |
| GPU information unavailable     | `nvidia-smi` unavailable                | Check NVIDIA drivers and run `nvidia-smi`                |
| No faults appear                | Thresholds have not been crossed        | Generate valid system/demo load                          |
| Recovery fails                  | Linux permissions or unsupported action | Check backend logs and system permissions                |
| Recovery returns HTTP 400       | Wrong confirmation level or invalid target | Confirm at the action's required level; check PID / interface / PCI slot |
| Root-only recovery action fails | Backend not running with required privileges | Run with the needed privileges; FBL will not modify sudoers |
| Forecasts show "unavailable"    | Not enough history yet                  | Wait for at least 8 samples spanning 15 minutes          |
| Aging score not shown           | First 300 s warm-up not finished        | Let the collector run longer                             |
| Chat assistant shows an error   | API key missing/rejected or library missing | Set the assistant environment variables and restart `CM.py` |
| Synthetic fault does not appear | Demo endpoint/backend unavailable       | Check the backend and demo endpoint                      |
| Example faults appear initially | Live telemetry server is not connected  | Start the backend and verify the frontend server address |

---

# CLI / API Reference

FBL is primarily a **web dashboard and telemetry service**, rather than a traditional command-line application.

There are no major user-facing CLI arguments required for normal operation. The one command-line tool is the diagnostic service:

```bash
fbl-diagnostic
```

The main interaction is through:

* React web dashboard
* Flask REST APIs
* Backend monitoring process

Important APIs include:

```text
GET  /metrics
GET  /inventory
GET  /link_health

GET  /recovery/process_candidates

POST /recovery/execute

POST /api/chatbot/message
POST /api/chatbot/reset

/demo/<component>/<severity>
```

For normal use, start the backend and frontend and access the dashboard through a web browser.

---

# Project Data Flow

The complete monitoring flow is:

```text
Linux Hardware
      ↓
CM.py Telemetry Collector
      ↓
Metrics / Inventory / Link Health
      ↓
SQLite Persistence (180-day history)
      ↓
Frontend API Polling
      ↓
Threshold Evaluation
      ↓
Fault Generation
      ↓
Active Fault Log
      ↓
Root Cause Analysis + Stress-Source Attribution
      ↓
Recovery Recommendation
      ↓
Operator Confirmation
      ↓
Allowlist + Target Validation
      ↓
Recovery Execution
      ↓
Audit Log (JSONL + SQLite)
      ↓
Telemetry Verification
      ↓
Fault Cleared
```

---

# Project Status

| Feature                                | Status                              |
| -------------------------------------- | ----------------------------------- |
| CPU Monitoring                         | Working                             |
| GPU Monitoring                         | Working                             |
| RAM Monitoring                         | Working                             |
| Storage Monitoring                     | Working                             |
| Network Monitoring                     | Working                             |
| PCIe / I/O Monitoring                  | Working                             |
| Fault Detection                        | Working                             |
| Active Fault Log                       | Working                             |
| Counter-Based Health Score             | Working                             |
| Root Cause Analysis                    | Working                             |
| Stress-Source Attribution              | Working                             |
| Allowlisted, Confirmed Recovery        | Working                             |
| Automatic NIC Healing                  | Working                             |
| Incident Analysis / `fbl-diagnostic`   | Working                             |
| On-Demand Utilities (17 checks)        | Working                             |
| Threshold-Crossing Forecast (OLS)      | Working                             |
| Exposure-Hour Aging Score              | Working                             |
| Historical Reports (PDF/DOCX/CSV/JSON) | Working                             |
| Chat Assistant                         | Working (needs an API key)          |
| Synthetic Monitoring                   | Working                             |
| Unit Tests                             | Aging, stress-source, incident analysis |
| Digital Twin                           | Experimental, not connected to console |
| Multi-sample Fault Persistence         | Not Implemented                     |
| Multi-host Monitoring                  | Not Implemented                     |
| WebSocket / SSE Streaming              | Not Implemented                     |
| Server-side Authentication             | Not Implemented                     |
| Real-time Alerting (e-mail / messaging)| Not Implemented                     |
| Pinned Dependency Versions             | Not Implemented                     |

---

# Known Limitations

* Thresholds are currently defined in source code rather than through a UI configuration screen.
* A single abnormal polling cycle can create a threshold fault.
* Short spikes can therefore create temporary faults.
* NIC and I/O thresholds are currently demonstration values (production values are recorded in the code).
* Authentication and roles are enforced **in the browser only**, and CORS is unrestricted. Server-side authentication and authorization are required before production use.
* There is no dedicated process-down/service-down fault detector.
* CPU and GPU synthetic injection is not currently used.
* GPU live monitoring depends on `nvidia-smi` for detailed metrics.
* The console link-health score and the backend health score use different alert penalties, so the two values can differ for the same alerts.
* Link health and inventory refresh every 30 s and can lag the 5 s metric cards.
* External commands (`lspci`, `dmidecode`, `nvidia-smi`) can delay a collection cycle; this has not been measured.
* FBL monitors a single host only; there is no real-time alerting and no WebSocket/SSE streaming.
* There is no systematic performance benchmark yet (detection latency, recovery time and forecast accuracy still need controlled fault-injection experiments).
* Dependency versions are not pinned.

---

# Future Work

* Multi-host monitoring
* Real-time alerts through e-mail or messaging platforms
* Server-side authentication and authorization
* Production calibration of Network and PCIe/I/O thresholds
* Integration of a Digital Twin to simulate recovery actions before execution
* Controlled fault-injection experiments to measure detection latency, recovery time and forecasting performance
* Persisting forecasts for auditing

---

# How to Contribute

To modify the project:

1. Create a new branch.
2. Make the required changes.
3. Install frontend and backend dependencies.
4. Run the backend locally.
5. Run the frontend locally.
6. Test the monitoring functionality.
7. Test fault detection using real or synthetic conditions.
8. Test the recovery flow (confirmation levels, target validation and audit logging).
9. Verify that the UI displays the expected results.
10. Submit the changes for review.

When modifying threshold or recovery logic, test both the telemetry collection and frontend fault behavior.

If automated tests are available in the repository, run the configured test command before submitting changes.

---

# License

This project is licensed under the BSD-3-Clause license. For the complete license text please check the [LICENSE](https://github.com/university-connect/framework-block-ledger/blob/main/LICENSE) file.

SPDX-License-Identifier: BSD-3-Clause
