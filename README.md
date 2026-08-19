# Framework Block Ledger (FBL)

## Project Description

Framework Block Ledger (FBL) is a **Linux system monitoring and fault management platform** that monitors the health and performance of a machine in real time.

FBL collects live system information and monitors:

* CPU
* GPU
* RAM
* Disk
* Network/NIC
* I/O

When a monitored value crosses a defined threshold, FBL generates a fault and displays it in the **Active Fault Log**.

The user can open a fault to view its current condition, supporting evidence, likely root cause, and recommended recovery actions.

FBL also provides **operator-confirmed recovery/self-healing actions**, such as pausing, renicing, or terminating resource-heavy processes.

For demonstrations and testing, the project supports **synthetic fault generation** for RAM, Disk, NIC, and I/O. This allows faults to be demonstrated without intentionally overloading the real hardware.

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

# Users Guide

## Installation

FBL consists of a React frontend and a Python/Flask backend.

### Requirements

The project requires:

* Linux system
* Python 3
* Node.js and npm
* Required Python packages
* Required npm packages
* NVIDIA drivers and `nvidia-smi` for detailed NVIDIA GPU metrics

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

Start the monitoring server:

```bash
python3 CM.py
```

The Python/Flask backend runs on **port 5000**.

The backend collects telemetry from the Linux system and provides it through REST APIs.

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

Start the React/Vite application using the project's configured npm development command.

The frontend connects to the Python backend and displays live system information.

---

# Usage

After starting the backend and frontend:

1. Open the FBL web dashboard.
2. The frontend connects to the Linux monitoring server.
3. The Python backend collects system telemetry.
4. The dashboard displays the current system health.
5. Telemetry is refreshed approximately every **5 seconds**.
6. When a monitored value crosses a threshold, a fault is generated.
7. The fault appears in the **Active Fault Log**.
8. The user can open the fault to view its details and root-cause information.
9. Recommended recovery actions are displayed.
10. The user confirms the recovery action when required.
11. The backend executes the recovery action on the Linux machine.
12. The system checks the telemetry again.
13. When the abnormal condition is resolved, the fault is removed from the active fault list.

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

---

# System Monitoring

FBL collects live information from the Linux machine.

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

## Disk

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

---

## I/O

The system monitors:

* Disk busy percentage
* Queue depth
* Latency
* Throughput

---

# Fault Detection

FBL uses **threshold-based fault detection**.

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
| RAM      | Swap           |                 50% |        — |
| Disk     | Capacity       |                 80% |      90% |
| I/O      | Busy           |                 25% |      50% |
| I/O      | Queue Depth    |                   4 |       12 |
| I/O      | Latency        |               20 ms |   100 ms |
| I/O      | Throughput     |             50 MB/s | 150 MB/s |
| NIC      | Utilization    |                 10% |      20% |
| NIC      | Error Counters |                >100 |        — |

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

The fault is generated during the next frontend telemetry polling cycle after the abnormal value is detected.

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
Linux Recovery Action
      ↓
Telemetry Verification
      ↓
Fault Cleared
```

Depending on the fault and available capabilities, recovery actions may include:

* Renicing a process
* Pausing a process
* Terminating a process
* Killing a process
* GPU-related recovery actions

Recovery actions are executed on the Linux host through the backend.

The system then checks the telemetry again to determine whether the fault condition has been resolved.

The operator must confirm recovery actions where confirmation is required.

---

# Synthetic / Demo Monitoring

FBL supports synthetic monitoring for demonstrations and testing.

Synthetic fault generation is available for:

* RAM
* Disk
* NIC
* I/O

The synthetic monitor changes the values presented to the monitoring pipeline so that warning and critical conditions can be demonstrated without intentionally stressing the real hardware.

CPU and GPU continue to use real telemetry.

The project also contains a **Digital Twin** capability that can simulate recovery outcomes without actually affecting real processes.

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

## Connectivity

Provides network/connectivity-related information.

## Fault Detection

Provides:

* Active Fault Log
* Fault details
* Root cause
* Evidence
* Recovery recommendations
* Recovery Console

## Utilities

Provides project utility functionality.

## Reports

Provides reporting and system information.

The frontend receives telemetry from the Flask backend using HTTP polling.

The current telemetry polling interval is approximately **5 seconds**.

---

# Architecture

```text
                    ┌──────────────────────┐
                    │    React Frontend    │
                    │      Dashboard       │
                    └──────────┬───────────┘
                               │
                            HTTP API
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
                    │   Disk / NIC / I/O   │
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
                     └─────────┬─────────┘
                               │
                     ┌─────────▼─────────┐
                     │ Fault Verification│
                     └───────────────────┘
```

SQLite is used for telemetry and health-summary persistence.

---

# Backend APIs

The Python backend provides telemetry, recovery and demonstration APIs.

| API                            | Method  | Purpose                                                |
| ------------------------------ | ------- | ------------------------------------------------------ |
| `/metrics`                     | GET     | Current system metrics                                 |
| `/inventory`                   | GET     | System/hardware inventory                              |
| `/link_health`                 | GET     | Link and system health information                     |
| `/recovery/execute`            | POST    | Execute an approved recovery action                    |
| `/recovery/process_candidates` | GET     | Retrieve processes that can be considered for recovery |
| `/demo/...`                    | Various | Generate synthetic demo conditions                     |

The frontend uses these APIs to retrieve live data and perform recovery operations.

---

# Error Situations and Troubleshooting

| Problem                         | Possible Cause                          | Solution                                                 |
| ------------------------------- | --------------------------------------- | -------------------------------------------------------- |
| Dashboard cannot connect        | Backend is not running                  | Start `CM.py`                                            |
| Dashboard cannot connect        | Incorrect `VITE_LINUX_SERVER`           | Check the frontend environment configuration             |
| GPU information unavailable     | `nvidia-smi` unavailable                | Check NVIDIA drivers and run `nvidia-smi`                |
| No faults appear                | Thresholds have not been crossed        | Generate valid system/demo load                          |
| Recovery fails                  | Linux permissions or unsupported action | Check backend logs and system permissions                |
| Synthetic fault does not appear | Demo endpoint/backend unavailable       | Check the backend and demo endpoint                      |
| Example faults appear initially | Live telemetry server is not connected  | Start the backend and verify the frontend server address |

---

# CLI / API Reference

FBL is primarily a **web dashboard and telemetry service**, rather than a traditional command-line application.

There are no major user-facing CLI arguments required for normal operation.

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

/demo/...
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
SQLite Persistence
      ↓
Frontend API Polling
      ↓
Threshold Evaluation
      ↓
Fault Generation
      ↓
Active Fault Log
      ↓
Root Cause Analysis
      ↓
Recovery Recommendation
      ↓
Operator Confirmation
      ↓
Recovery Execution
      ↓
Telemetry Verification
      ↓
Fault Cleared
```

---

# Project Status

| Feature                        | Status          |
| ------------------------------ | --------------- |
| CPU Monitoring                 | Working         |
| GPU Monitoring                 | Working         |
| RAM Monitoring                 | Working         |
| Disk Monitoring                | Working         |
| Network Monitoring             | Working         |
| I/O Monitoring                 | Working         |
| Fault Detection                | Working         |
| Active Fault Log               | Working         |
| Root Cause Analysis            | Working         |
| Self-Healing / Recovery        | Working         |
| Synthetic Monitoring           | Working         |
| Digital Twin                   | Simulation      |
| Multi-sample Fault Persistence | Not Implemented |

---

# Known Limitations

* Thresholds are currently defined in source code rather than through a UI configuration screen.
* A single abnormal polling cycle can create a threshold fault.
* Short spikes can therefore create temporary faults.
* NIC and I/O thresholds are currently intended for demonstration/testing.
* There is no dedicated process-down/service-down fault detector.
* CPU and GPU synthetic injection is not currently used.
* GPU live monitoring depends on `nvidia-smi` for detailed metrics.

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
8. Test the recovery flow.
9. Verify that the UI displays the expected results.
10. Submit the changes for review.

When modifying threshold or recovery logic, test both the telemetry collection and frontend fault behavior.

If automated tests are available in the repository, run the configured test command before submitting changes.

---

# License

This project is licensed under the BSD-3-Clause license. For the complete license text please check the [LICENSE](https://github.com/university-connect/framework-block-ledger/blob/main/LICENSE) file.

SPDX-License-Identifier: BSD-3-Clause
