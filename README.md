# Statistical Network Reliability Analyzer

A network reliability investigation platform combining computer networking, statistical analysis and interactive data visualisation.

I started this project because I wanted to understand network reliability beyond simply checking whether a destination responds to a ping. A network can remain reachable while experiencing significant performance degradation, and unsuccessful measurements do not necessarily mean that the network itself has failed.

The aim was to build a tool that could distinguish between these situations using actual network measurements and statistical analysis.

## Overview

![Dashboard overview](docs/images/overview.png)

The application combines a Python measurement engine, an R statistical analysis engine, a FastAPI backend and an interactive React/TypeScript frontend.

Measurements were collected using an isolated Linux network laboratory, where latency, packet loss and recovery scenarios could be deliberately introduced and investigated.

## Features

- Concurrent ICMP measurement collection
- Monotonic-clock probe scheduling
- Scheduler overload and missed-measurement detection
- Measurement integrity validation
- Network reliability and coverage analysis
- Latency distribution and percentile analysis
- Operational state classification
- Failure-run and recovery detection
- Temporal autocorrelation analysis
- Effective sample size estimation
- Configurable latency change-point detection
- Independent analysis of multiple measurement streams
- Searchable observation inspector with raw JSON records
- Interactive analytical configuration

## Latency analysis

![Latency investigation](docs/images/latency.png)

The latency analysis engine evaluates successful measurements using:

- Mean and median RTT
- Minimum and maximum RTT
- Standard deviation
- Median absolute deviation
- Interquartile range
- P95 and P99 latency
- Quantile sample-support indicators

Unsuccessful measurements are not treated as zero-latency observations.

## Reliability and measurement uncertainty

![Reliability analysis](docs/images/reliability.png)

One of the important distinctions in this project is between network failures and measurement failures.

A missed measurement does not provide evidence that the network was unavailable. The application therefore calculates observed success, measurement coverage and lower and upper success bounds separately.

## Operational states and recovery

![Operational state analysis](docs/images/state-analysis.png)

Measurements are classified into four operational states:

| State | Description |
|---|---|
| HEALTHY | Successful measurement within the latency threshold |
| DEGRADED | Successful measurement exceeding the threshold |
| FAILED | Observed unsuccessful network probe |
| UNKNOWN | Missing or invalid measurement evidence |

Consecutive states are grouped into operational runs, allowing failure patterns and subsequent recovery events to be investigated.

## Statistical analysis

![Temporal dependence analysis](docs/images/dependence.png)

The mathematics was actually the most challenging part of this project.

Collecting network measurements was relatively straightforward compared to determining what those measurements could reliably tell me.

Consecutive latency observations are not necessarily statistically independent. Temporal autocorrelation can reduce the effective amount of information available, while insufficient sample sizes can make percentile estimates and change-point detection unreliable.

This required investigating concepts such as:

- Temporal dependence and lag-1 autocorrelation
- Effective sample size under an AR(1) approximation
- Robust measures of dispersion
- Statistical uncertainty
- Latency regime changes
- False alarms under correlated observations

I experimented with different detection methods, window sizes, correlation levels and latency changes to understand their limitations.

Rather than presenting every statistical result as a definitive conclusion, I wanted the application to make those limitations visible.

## Measurement inspector

![Observation inspector](docs/images/observations.png)

Individual observations can be searched, filtered and inspected, including their original JSON records, scheduling delays, measurement outcomes and stream identifiers.

This makes it possible to investigate the evidence behind the aggregated statistics.

## Network laboratory

The measurement laboratory consists of:

- Two client namespaces
- Four routing namespaces
- One server namespace
- Virtual Ethernet interfaces
- Primary and alternative routing paths
- Linux traffic control and NetEm

Controlled experiments included normal latency, packet loss, network recovery, scheduler saturation and scheduling delays.

The included datasets contain measurements from this isolated laboratory.

## Architecture

```text
Linux Network Laboratory
          |
          v
Python Measurement Collector
          |
          v
     JSONL Storage
          |
          v
 R Statistical Analysis
          |
          v
     FastAPI Backend
          |
          v
 React / TypeScript Dashboard
```

## Technologies

| Technology | Purpose |
|---|---|
| Python | Measurement collection, scheduling and validation |
| R | Statistical analysis |
| FastAPI | Backend API |
| React | Interactive frontend |
| TypeScript | Frontend application logic |
| Apache ECharts | Interactive data visualisation |
| Linux network namespaces | Isolated network experiments |
| NetEm | Controlled network impairment |
| Pytest | Automated testing |

## Installation

The project was developed and tested on Linux.

Requirements:

- Python 3.10 or compatible
- R and Rscript
- Node.js 24 and npm
- Linux networking utilities for collecting new measurements

### Python environment

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### R dependencies

```bash
Rscript -e 'install.packages(c("jsonlite", "dplyr"), repos="https://cloud.r-project.org")'
```

### Frontend dependencies

```bash
cd frontend
npm ci
cd ..
```

### Start the backend

From the project root:

```bash
source .venv/bin/activate
python -m uvicorn backend.main:app --reload
```

### Start the frontend

In a separate terminal:

```bash
cd frontend
npm run dev
```

Open the local address displayed by Vite.

The included datasets can be investigated without recreating the network laboratory or collecting new measurements.

## Run the statistical engine independently

```bash
Rscript analysis/export_analysis.R data/icmp-recovery.jsonl 50 100 statistical
```

The statistical results are exported as JSON.

## Testing

The project currently includes 91 automated Python tests covering observation validation and measurement scheduling.

```bash
python -m pytest -q
```

The frontend production build can be verified using:

```bash
cd frontend
npm run build
```

Manual integration testing was also performed across all nine application pages, including dataset switching, dynamic reanalysis and multi-stream isolation.

## Current limitations

This is an experimental, locally operated network investigation platform, not a production network monitoring service.

- Active measurement collection currently focuses on ICMP.
- Statistical change points indicate potential changes, not confirmed infrastructure faults.
- Effective sample size estimates rely on approximate statistical assumptions.
- Measurement intervals do not establish exact continuous outage durations.
- The backend is intended for local use and is not hardened for unrestricted public hosting.

## What I learned

This project made me look at network reliability differently.

A successful ping does not necessarily mean a healthy network, and a missing measurement does not necessarily mean a failed network. Understanding the difference requires looking at the quality of the measurements themselves, not just the results.

It also gave me the opportunity to combine networking, Linux, software engineering and statistical analysis within one application.

Definitely one of my more challenging projects, but also one of the most interesting to build.
