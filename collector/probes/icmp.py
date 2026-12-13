import os
import re
import subprocess
import time
from uuid import uuid4
from typing import Optional

from collector.models import Observation, Outcome, Protocol

_RTT_RE = re.compile(r"\btime=([0-9]+(?:\.[0-9]+)?)\s*ms\b", re.IGNORECASE)


def extract_rtt(output: str) -> Optional[float]:
    if not output:
        return None
    match = _RTT_RE.search(output)
    if not match:
        return None
    return float(match.group(1))


def execute_ping(
    destination: str,
    timeout_ms: int = 2000,
    namespace: Optional[str] = None
) -> subprocess.CompletedProcess:

    if type(timeout_ms) is not int or timeout_ms <= 0:
        raise ValueError("timeout_ms must be a positive integer")

    ping_timeout_s = timeout_ms / 1000
    proc_timeout_s = ping_timeout_s + 1.0

    cmd = [
        "ping", "-n", "-c", "1",
        "-W", str(ping_timeout_s),
        "--", destination
    ]

    if namespace is not None:
        cmd = ["ip", "netns", "exec", namespace, *cmd]

    return subprocess.run(
        cmd,
        capture_output=True,
        text=True,
        check=False,
        timeout=proc_timeout_s,
        shell=False,
        env={**os.environ, "LC_ALL": "C"}
    )

_UNREACHABLE_RE = re.compile(
    r"(?:destination\s+host\s+unreachable|destination\s+net\s+unreachable|network\s+is\s+unreachable|host\s+is\s+unreachable|destination\s+unreachable)",
    re.IGNORECASE,
)

_MEASUREMENT_ERROR_RE = re.compile(
    r"(?:permission\s+denied|operation\s+not\s+permitted|name\s+or\s+service\s+not\s+known|temporary\s+failure\s+in\s+name\s+resolution|unknown\s+host|invalid\s+argument|socket\s+error|cannot\s+assign\s+requested\s+address)",
    re.IGNORECASE,
)


def classify_ping_result(result: subprocess.CompletedProcess) -> Outcome:
    stdout = result.stdout or ""
    stderr = result.stderr or ""
    combined = f"{stdout}\n{stderr}"
    rtt_ms = extract_rtt(stdout)

    if result.returncode == 0:
        if rtt_ms is not None:
            return Outcome.SUCCESS
        return Outcome.INVALID_RESPONSE

    if _UNREACHABLE_RE.search(combined):
        return Outcome.UNREACHABLE

    if _MEASUREMENT_ERROR_RE.search(combined):
        return Outcome.MEASUREMENT_ERROR

    if result.returncode == 1:
        return Outcome.TIMEOUT

    return Outcome.MEASUREMENT_ERROR

def probe_icmp(
    destination: str,
    agent_id: str,
    session_id: str,
    stream_id: str,
    seq_id: int,
    scheduled_at_ns: int,
    expected_interval_ms: int = 1000,
    timeout_ms: int = 2000,
    namespace: Optional[str] = None,
) -> Observation:
    obs_id = str(uuid4())
    wall_start_ns = time.time_ns()
    mono_start_ns = time.monotonic_ns()
    rtt_ms: Optional[float] = None
    measurement_error: Optional[str] = None

    try:
        completed = execute_ping(
            destination=destination,
            timeout_ms=timeout_ms,
            namespace=namespace,
        )
        outcome = classify_ping_result(completed)
        if outcome == Outcome.SUCCESS:
            rtt_ms = extract_rtt(completed.stdout or "")
        elif outcome == Outcome.MEASUREMENT_ERROR:
            stderr_text = (completed.stderr or "").strip()
            stdout_text = (completed.stdout or "").strip()
            measurement_error = (
                stderr_text
                or stdout_text
                or f"ping exited with status {completed.returncode}"
            )
    except subprocess.TimeoutExpired as exc:
        outcome = Outcome.MEASUREMENT_ERROR
        measurement_error = f"subprocess TimeoutExpired: {exc}"
    except FileNotFoundError as exc:
        outcome = Outcome.MEASUREMENT_ERROR
        measurement_error = f"FileNotFoundError: {exc}"
    except PermissionError as exc:
        outcome = Outcome.MEASUREMENT_ERROR
        measurement_error = f"PermissionError: {exc}"
    except OSError as exc:
        outcome = Outcome.MEASUREMENT_ERROR
        measurement_error = f"OSError: {exc}"

    mono_end_ns = time.monotonic_ns()

    return Observation(
        observation_id=obs_id,
        agent_id=agent_id,
        session_id=session_id,
        stream_id=stream_id,
        seq_id=seq_id,
        scheduled_at_ns=scheduled_at_ns,
        started_at_ns=wall_start_ns,
        monotonic_start_ns=mono_start_ns,
        monotonic_end_ns=mono_end_ns,
        expected_interval_ms=expected_interval_ms,
        destination=destination,
        protocol=Protocol.ICMP,
        outcome=outcome,
        timeout_ms=timeout_ms,
        latency_ms=rtt_ms,
        resolved_ip=None,
        source_iface=None,
        measurement_error=measurement_error,
    )