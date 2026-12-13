import copy
import math
from typing import Any

import pytest

from collector.models import Observation, Outcome, Protocol


@pytest.fixture
def valid_observation() -> Observation:
    return Observation(
        observation_id="obs-001",
        agent_id="agent-01",
        session_id="sess-01",
        stream_id="stream-01",
        seq_id=0,
        scheduled_at_ns=1_797_177_600_000_000_000,
        started_at_ns=1_797_177_600_005_000_000,
        monotonic_start_ns=100_000_000_000,
        monotonic_end_ns=100_025_000_000,
        expected_interval_ms=1000,
        destination="10.10.1.20",
        protocol=Protocol.TCP,
        outcome=Outcome.SUCCESS,
        timeout_ms=2000,
        latency_ms=12.5,
        resolved_ip="10.10.1.20",
        source_iface="eth0",
        destination_port=443,
        measurement_error=None,
    )


def test_valid_observation_creation(valid_observation: Observation):
    assert valid_observation.observation_id == "obs-001"
    assert valid_observation.protocol == Protocol.TCP
    assert valid_observation.outcome == Outcome.SUCCESS
    assert valid_observation.latency_ms == 12.5


def test_negative_sequence_id(valid_observation: Observation):
    data = valid_observation.to_dict()
    data.pop("duration_ms")
    data.pop("scheduling_delay_ms")
    data["seq_id"] = -1
    with pytest.raises(ValueError):
        Observation.from_dict(data)


def test_negative_latency(valid_observation: Observation):
    data = valid_observation.to_dict()
    data.pop("duration_ms")
    data.pop("scheduling_delay_ms")
    data["latency_ms"] = -0.1
    with pytest.raises(ValueError):
        Observation.from_dict(data)


def test_infinite_latency(valid_observation: Observation):
    data = valid_observation.to_dict()
    data.pop("duration_ms")
    data.pop("scheduling_delay_ms")
    data["latency_ms"] = math.inf
    with pytest.raises(ValueError):
        Observation.from_dict(data)


@pytest.mark.parametrize("bad_port", [0, -1, 65536, 70000])
def test_invalid_destination_port(valid_observation: Observation, bad_port: int):
    data = valid_observation.to_dict()
    data.pop("duration_ms")
    data.pop("scheduling_delay_ms")
    data["destination_port"] = bad_port
    with pytest.raises(ValueError):
        Observation.from_dict(data)


def test_reversed_monotonic_timestamps(valid_observation: Observation):
    data = valid_observation.to_dict()
    data.pop("duration_ms")
    data.pop("scheduling_delay_ms")
    data["monotonic_start_ns"] = "200000000000"
    data["monotonic_end_ns"] = "199999999999"
    with pytest.raises(ValueError):
        Observation.from_dict(data)


@pytest.mark.parametrize("bad_error", [None, "", "   "])
def test_missing_measurement_error_description(valid_observation: Observation, bad_error):
    data = valid_observation.to_dict()
    data.pop("duration_ms")
    data.pop("scheduling_delay_ms")
    data["outcome"] = Outcome.MEASUREMENT_ERROR.value
    data["measurement_error"] = bad_error
    with pytest.raises(ValueError):
        Observation.from_dict(data)


def test_duration_calculation(valid_observation: Observation):
    assert valid_observation.duration_ms == pytest.approx(25.0)


def test_scheduling_delay_calculation(valid_observation: Observation):
    assert valid_observation.scheduling_delay_ms == pytest.approx(5.0)


def test_json_round_trip(valid_observation: Observation):
    restored = Observation.from_json(valid_observation.to_json())
    assert restored == valid_observation


def test_nanosecond_precision_preservation():
    obs = Observation(
        observation_id="obs-ns",
        agent_id="agent-01",
        session_id="sess-01",
        stream_id="stream-01",
        seq_id=1,
        scheduled_at_ns=1_797_177_600_123_456_789,
        started_at_ns=1_797_177_600_123_456_790,
        monotonic_start_ns=1_797_177_600_987_654_321,
        monotonic_end_ns=1_797_177_600_987_654_322,
        expected_interval_ms=1000,
        destination="10.10.1.20",
        protocol=Protocol.TCP,
        outcome=Outcome.SUCCESS,
        timeout_ms=2000,
    )
    restored = Observation.from_json(obs.to_json())
    assert restored == obs
    assert restored.scheduled_at_ns == 1_797_177_600_123_456_789
    assert restored.started_at_ns == 1_797_177_600_123_456_790
    assert restored.monotonic_start_ns == 1_797_177_600_987_654_321
    assert restored.monotonic_end_ns == 1_797_177_600_987_654_322
    assert restored.started_at_ns - restored.scheduled_at_ns == 1
    assert restored.monotonic_end_ns - restored.monotonic_start_ns == 1


@pytest.mark.parametrize(
    "bad_json",
    [
        '{"latency_ms": NaN}',
        '{"latency_ms": Infinity}',
        '{"latency_ms": -Infinity}',
    ],
)
def test_non_standard_json_constants(bad_json: str):
    with pytest.raises(ValueError):
        Observation.from_json(bad_json)


def test_input_dictionary_preservation(valid_observation: Observation):
    serialized = valid_observation.to_dict()
    snapshot = copy.deepcopy(serialized)

    Observation.from_dict(serialized)

    assert serialized == snapshot


@pytest.mark.parametrize(
    "field_name,bad_value",
    [
        ("observation_id", ""),
        ("observation_id", "   "),
        ("observation_id", 123),
        ("agent_id", ""),
        ("session_id", ""),
        ("stream_id", ""),
        ("destination", ""),
        ("destination", None),
    ],
)
def test_invalid_required_strings(
    valid_observation: Observation, field_name: str, bad_value: Any
):
    data = valid_observation.to_dict()
    data.pop("duration_ms")
    data.pop("scheduling_delay_ms")
    data[field_name] = bad_value
    with pytest.raises(ValueError):
        Observation.from_dict(data)


@pytest.mark.parametrize(
    "field_name,bad_value",
    [
        ("seq_id", True),
        ("seq_id", False),
        ("seq_id", 1.0),
        ("scheduled_at_ns", True),
        ("started_at_ns", False),
        ("monotonic_start_ns", True),
        ("monotonic_end_ns", False),
        ("expected_interval_ms", True),
        ("expected_interval_ms", 1000.0),
        ("timeout_ms", False),
        ("timeout_ms", 2000.0),
    ],
)
def test_strict_integer_fields_reject_bools_and_floats(
    valid_observation: Observation, field_name: str, bad_value: Any
):
    data = valid_observation.to_dict()
    data.pop("duration_ms")
    data.pop("scheduling_delay_ms")
    data[field_name] = bad_value
    with pytest.raises(ValueError):
        Observation.from_dict(data)


@pytest.mark.parametrize("bad_port", [True, False, 443.5, "443"])
def test_destination_port_type_validation(valid_observation: Observation, bad_port: Any):
    data = valid_observation.to_dict()
    data.pop("duration_ms")
    data.pop("scheduling_delay_ms")
    data["destination_port"] = bad_port
    with pytest.raises(ValueError):
        Observation.from_dict(data)


@pytest.mark.parametrize("bad_protocol", [None, "invalid_proto", 123])
def test_protocol_validation(valid_observation: Observation, bad_protocol: Any):
    data = valid_observation.to_dict()
    data.pop("duration_ms")
    data.pop("scheduling_delay_ms")
    data["protocol"] = bad_protocol
    with pytest.raises(ValueError):
        Observation.from_dict(data)


@pytest.mark.parametrize("bad_outcome", [None, "something_invalid", 456])
def test_outcome_validation(valid_observation: Observation, bad_outcome: Any):
    data = valid_observation.to_dict()
    data.pop("duration_ms")
    data.pop("scheduling_delay_ms")
    data["outcome"] = bad_outcome
    with pytest.raises(ValueError):
        Observation.from_dict(data)


def test_valid_enum_deserialisation(valid_observation: Observation):
    data = valid_observation.to_dict()
    data["protocol"] = "icmp"
    data["outcome"] = "success"
    restored = Observation.from_dict(data)
    assert restored.protocol is Protocol.ICMP
    assert restored.outcome is Outcome.SUCCESS


@pytest.mark.parametrize("bad_latency", [True, False, "12.5", -1])
def test_latency_type_validation(valid_observation: Observation, bad_latency: Any):
    data = valid_observation.to_dict()
    data.pop("duration_ms")
    data.pop("scheduling_delay_ms")
    data["latency_ms"] = bad_latency
    with pytest.raises(ValueError):
        Observation.from_dict(data)


@pytest.mark.parametrize(
    "field_name,bad_value",
    [
        ("resolved_ip", 12345),
        ("source_iface", True),
        ("measurement_error", 404),
    ],
)
def test_optional_string_fields_reject_non_strings(
    valid_observation: Observation, field_name: str, bad_value: Any
):
    data = valid_observation.to_dict()
    data.pop("duration_ms")
    data.pop("scheduling_delay_ms")
    data[field_name] = bad_value
    with pytest.raises(ValueError):
        Observation.from_dict(data)


@pytest.mark.parametrize(
    "bad_ts",
    [
        1797177600123456789.5,
        "1797177600123456789.5",
        "1.7971776e18",
        "not_a_timestamp",
        True,
    ],
)
def test_from_dict_rejects_float_and_malformed_timestamps(
    valid_observation: Observation, bad_ts: Any
):
    data = valid_observation.to_dict()
    data.pop("duration_ms")
    data.pop("scheduling_delay_ms")
    data["started_at_ns"] = bad_ts
    with pytest.raises(ValueError):
        Observation.from_dict(data)

def test_missed_observation(valid_observation):
    data = valid_observation.to_dict()

    data.update(
        outcome="scheduler_missed",
        started_at_ns=None,
        monotonic_start_ns=None,
        monotonic_end_ns=None,
        latency_ms=None
    )

    observation = Observation.from_dict(data)

    assert observation.outcome is Outcome.SCHEDULER_MISSED
    assert observation.duration_ms is None
    assert observation.scheduling_delay_ms is None
    assert observation.latency_ms is None

    assert Observation.from_json(observation.to_json()) == observation


def test_missed_observation_with_timestamps(valid_observation):
    data = valid_observation.to_dict()
    data["outcome"] = "scheduler_missed"

    with pytest.raises(ValueError):
        Observation.from_dict(data)


def test_missed_observation_with_latency(valid_observation):
    data = valid_observation.to_dict()

    data.update(
        outcome="scheduler_missed",
        started_at_ns=None,
        monotonic_start_ns=None,
        monotonic_end_ns=None,
        latency_ms=10.0
    )

    with pytest.raises(ValueError):
        Observation.from_dict(data)


def test_executed_observation_without_timestamps(valid_observation):
    data = valid_observation.to_dict()
    data["started_at_ns"] = None

    with pytest.raises(ValueError):
        Observation.from_dict(data)

from collector.models import MissedReason


@pytest.mark.parametrize("reason", list(MissedReason))
def test_missed_reason_roundtrip(valid_observation, reason):
    data = valid_observation.to_dict()

    data.update(
        outcome="scheduler_missed",
        started_at_ns=None,
        monotonic_start_ns=None,
        monotonic_end_ns=None,
        latency_ms=None,
        missed_reason=reason.value
    )

    observation = Observation.from_dict(data)

    assert observation.missed_reason is reason
    assert Observation.from_json(observation.to_json()) == observation


def test_success_with_missed_reason(valid_observation):
    data = valid_observation.to_dict()
    data["missed_reason"] = "worker_capacity"

    with pytest.raises(ValueError):
        Observation.from_dict(data)


def test_invalid_missed_reason(valid_observation):
    data = valid_observation.to_dict()
    data["missed_reason"] = "invalid_reason"

    with pytest.raises(ValueError):
        Observation.from_dict(data)