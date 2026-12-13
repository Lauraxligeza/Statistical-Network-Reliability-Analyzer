import time
from pathlib import Path
from uuid import uuid4
from typing import Optional
from collections import Counter
from concurrent.futures import ThreadPoolExecutor, as_completed

from collector.models import Observation, Protocol, Outcome, MissedReason
from collector.probes.icmp import probe_icmp
from collector.storage import append_observation


def run_icmp_stream(
    destination: str,
    output_path: Path,
    count: int = 100,
    interval_ms: int = 1000,
    timeout_ms: int = 2000,
    namespace: Optional[str] = None,
    agent_id: str = "agent-01",
    max_workers: int = 5,
    lateness_tolerance_ms: Optional[int] = None
) -> None:

    for name, value in (
        ("count", count),
        ("interval_ms", interval_ms),
        ("timeout_ms", timeout_ms),
        ("max_workers", max_workers)
    ):
        if type(value) is not int or value <= 0:
            raise ValueError(f"{name} must be a positive integer")

    if lateness_tolerance_ms is None:
        lateness_tolerance_ms = max(1, interval_ms // 10)

    if type(lateness_tolerance_ms) is not int or lateness_tolerance_ms < 0:
        raise ValueError(
            "lateness_tolerance_ms must be a non-negative integer"
        )

    session_id = str(uuid4())
    stream_id = f"icmp-{namespace or 'default'}-{destination}"

    interval_ns = interval_ms * 1_000_000
    tolerance_ns = lateness_tolerance_ms * 1_000_000

    pending = {}
    counts = Counter()
    missed_counts = Counter()

    def persist(observation):
        append_observation(output_path, observation)
        counts[observation.outcome.value] += 1

        if observation.missed_reason is not None:
            missed_counts[observation.missed_reason.value] += 1

        delay = (
            f"{observation.scheduling_delay_ms:.3f} ms"
            if observation.scheduling_delay_ms is not None
            else "N/A"
        )

        reason = (
            f" | Reason: {observation.missed_reason.value}"
            if observation.missed_reason is not None
            else ""
        )

        print(
            f"[{observation.seq_id + 1}/{count}] "
            f"{observation.outcome.value.upper()} | "
            f"Scheduling delay: {delay}{reason}",
            flush=True
        )

    def collect_completed():
        for seq_id, future in list(pending.items()):
            if future.done():
                persist(future.result())
                del pending[seq_id]

    def record_missed(seq_id, scheduled_wall_ns, reason):
        observation = Observation(
            observation_id=str(uuid4()),
            agent_id=agent_id,
            session_id=session_id,
            stream_id=stream_id,
            seq_id=seq_id,
            scheduled_at_ns=scheduled_wall_ns,
            started_at_ns=None,
            monotonic_start_ns=None,
            monotonic_end_ns=None,
            expected_interval_ms=interval_ms,
            destination=destination,
            protocol=Protocol.ICMP,
            outcome=Outcome.SCHEDULER_MISSED,
            timeout_ms=timeout_ms,
            latency_ms=None,
            missed_reason=reason
        )

        persist(observation)

    print(f"Session: {session_id}")
    print(f"Stream: {stream_id}")
    print(f"Interval: {interval_ms} ms")
    print(f"Maximum concurrent probes: {max_workers}")
    print(f"Lateness tolerance: {lateness_tolerance_ms} ms\n")

    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        base_wall_ns = time.time_ns()
        base_mono_ns = time.monotonic_ns()

        for seq_id in range(count):
            scheduled_mono_ns = base_mono_ns + seq_id * interval_ns
            scheduled_wall_ns = base_wall_ns + seq_id * interval_ns

            remaining_ns = scheduled_mono_ns - time.monotonic_ns()

            if remaining_ns > 0:
                time.sleep(remaining_ns / 1_000_000_000)

            collect_completed()

            lateness_ns = time.monotonic_ns() - scheduled_mono_ns

            if lateness_ns > tolerance_ns:
                record_missed(
                    seq_id,
                    scheduled_wall_ns,
                    MissedReason.SCHEDULING_LATENESS
                )
                continue

            if len(pending) >= max_workers:
                record_missed(
                    seq_id,
                    scheduled_wall_ns,
                    MissedReason.WORKER_CAPACITY
                )
                continue

            pending[seq_id] = executor.submit(
                probe_icmp,
                destination=destination,
                agent_id=agent_id,
                session_id=session_id,
                stream_id=stream_id,
                seq_id=seq_id,
                scheduled_at_ns=scheduled_wall_ns,
                expected_interval_ms=interval_ms,
                timeout_ms=timeout_ms,
                namespace=namespace
            )

            print(f"[{seq_id + 1}/{count}] DISPATCHED", flush=True)

        for future in as_completed(pending.values()):
            persist(future.result())

        pending.clear()

    print("\n===== COLLECTION SUMMARY =====\n")

    for outcome, total in sorted(counts.items()):
        print(f"{outcome.upper()}: {total}")

    if missed_counts:
        print("\n===== MISSED MEASUREMENT REASONS =====\n")

        for reason, total in sorted(missed_counts.items()):
            print(f"{reason}: {total}")

    print(f"\nTotal recorded: {sum(counts.values())}/{count}")
    print(f"Collection completed: {output_path}")