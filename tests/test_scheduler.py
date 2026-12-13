from pathlib import Path
from unittest.mock import patch

import pytest

from collector.scheduler import run_icmp_stream
from collector.storage import read_observations
from collector.models import Outcome, MissedReason


@pytest.mark.parametrize(
    "parameter",
    ["count", "interval_ms", "timeout_ms", "max_workers"]
)
@pytest.mark.parametrize("value", [0, -1, True, 1.5])
def test_invalid_scheduler_parameters(tmp_path, parameter, value):
    with pytest.raises(ValueError):
        run_icmp_stream(
            destination="10.100.0.26",
            output_path=tmp_path / "test.jsonl",
            **{parameter: value}
        )


@pytest.mark.parametrize("value", [-1, True, 1.5])
def test_invalid_lateness_tolerance(tmp_path, value):
    with pytest.raises(ValueError):
        run_icmp_stream(
            destination="10.100.0.26",
            output_path=tmp_path / "test.jsonl",
            lateness_tolerance_ms=value
        )


def test_lateness_missed_slots(tmp_path):
    output = tmp_path / "lateness.jsonl"

    with patch(
        "collector.scheduler.time.monotonic_ns",
        side_effect=range(0, 1000000000, 10000000)
    ):
        with patch("collector.scheduler.probe_icmp") as probe:
            run_icmp_stream(
                destination="10.100.0.26",
                output_path=output,
                count=5,
                interval_ms=1,
                lateness_tolerance_ms=0
            )

            probe.assert_not_called()

    observations = read_observations(output)

    assert len(observations) == 5
    assert sorted(o.seq_id for o in observations) == list(range(5))

    for observation in observations:
        assert observation.outcome is Outcome.SCHEDULER_MISSED
        assert observation.missed_reason is MissedReason.SCHEDULING_LATENESS
        assert observation.started_at_ns is None
        assert observation.latency_ms is None

from concurrent.futures import Future
from uuid import uuid4
from collector.models import Observation, Protocol


def test_worker_capacity(tmp_path):
    output = tmp_path / "capacity.jsonl"
    future = Future()

    observation = Observation(
        observation_id=str(uuid4()),
        agent_id="agent-01",
        session_id="test-session",
        stream_id="test-stream",
        seq_id=0,
        scheduled_at_ns=0,
        started_at_ns=0,
        monotonic_start_ns=0,
        monotonic_end_ns=2000000000,
        expected_interval_ms=500,
        destination="10.100.0.26",
        protocol=Protocol.ICMP,
        outcome=Outcome.TIMEOUT,
        timeout_ms=2000
    )

    with patch("collector.scheduler.ThreadPoolExecutor") as executor:
        executor.return_value.__enter__.return_value.submit.return_value = future

        def complete_pending(futures):
            future.set_result(observation)
            return iter(futures)

        with patch(
            "collector.scheduler.as_completed",
            side_effect=complete_pending
        ):
            run_icmp_stream(
                destination="10.100.0.26",
                output_path=output,
                count=5,
                interval_ms=1,
                max_workers=1,
                lateness_tolerance_ms=1000
            )

    observations = read_observations(output)

    assert len(observations) == 5

    missed = [
        o for o in observations
        if o.outcome is Outcome.SCHEDULER_MISSED
    ]

    assert len(missed) == 4

    assert all(
        o.missed_reason is MissedReason.WORKER_CAPACITY
        for o in missed
    )

    assert sorted(o.seq_id for o in observations) == list(range(5))