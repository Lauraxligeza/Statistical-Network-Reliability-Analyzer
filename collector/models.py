import json
import math
import re
from dataclasses import asdict, dataclass
from enum import Enum
from typing import Any, Optional

_INT_STR_RE = re.compile(r"^[+-]?\d+$")


class Protocol(str, Enum):
    ICMP = "icmp"
    TCP = "tcp"
    UDP = "udp"
    DNS = "dns"


class Outcome(str, Enum):
    SUCCESS = "success"
    TIMEOUT = "timeout"
    REFUSED = "refused"
    UNREACHABLE = "unreachable"
    INVALID_RESPONSE = "invalid_response"
    MEASUREMENT_ERROR = "measurement_error"
    SCHEDULER_MISSED = "scheduler_missed"

class MissedReason(str, Enum):
    WORKER_CAPACITY = "worker_capacity"
    SCHEDULING_LATENESS = "scheduling_lateness"

class OperationalState(str, Enum):
    HEALTHY = "healthy"
    DEGRADED = "degraded"
    FAILED = "failed"
    UNKNOWN = "unknown"


def _is_strict_int(value: Any) -> bool:
    return type(value) is int


def _is_strict_number(value: Any) -> bool:
    return type(value) is int or type(value) is float


def _parse_strict_int(value: Any, field_name: str) -> int:
    if type(value) is int:
        return value

    if type(value) is str and _INT_STR_RE.fullmatch(value.strip()):
        return int(value.strip())

    raise ValueError(
        f"{field_name} must be an integer or valid decimal integer string"
    )


@dataclass(frozen=True)
class Observation:
    observation_id: str
    agent_id: str
    session_id: str
    stream_id: str
    seq_id: int
    scheduled_at_ns: int
    started_at_ns: Optional[int]
    monotonic_start_ns: Optional[int]
    monotonic_end_ns: Optional[int]
    expected_interval_ms: int
    destination: str
    protocol: Protocol
    outcome: Outcome
    timeout_ms: int
    latency_ms: Optional[float] = None
    resolved_ip: Optional[str] = None
    source_iface: Optional[str] = None
    destination_port: Optional[int] = None
    measurement_error: Optional[str] = None
    missed_reason: Optional[MissedReason] = None

    _NS_FIELDS = (
        "scheduled_at_ns",
        "started_at_ns",
        "monotonic_start_ns",
        "monotonic_end_ns",
    )

    _REQUIRED_ID_FIELDS = (
        "observation_id",
        "agent_id",
        "session_id",
        "stream_id",
        "destination",
    )

    _OPTIONAL_STR_FIELDS = (
        "resolved_ip",
        "source_iface",
        "measurement_error",
    )

    def __post_init__(self):
        for field_name in self._REQUIRED_ID_FIELDS:
            val = getattr(self, field_name)

            if type(val) is not str or not val.strip():
                raise ValueError(
                    f"{field_name} must be a non-empty string"
                )

        if type(self.protocol) is not Protocol:
            raise ValueError("protocol must be a Protocol instance")

        if type(self.outcome) is not Outcome:
            raise ValueError("outcome must be an Outcome instance")

        if self.missed_reason is not None:
            if type(self.missed_reason) is not MissedReason:
                raise ValueError(
                    "missed_reason must be a MissedReason instance"
                )

            if self.outcome != Outcome.SCHEDULER_MISSED:
                raise ValueError(
                    "Only missed measurements can have a missed_reason"
                )

        for field_name in (
            "seq_id",
            "scheduled_at_ns",
            "expected_interval_ms",
            "timeout_ms",
        ):
            val = getattr(self, field_name)

            if not _is_strict_int(val):
                raise ValueError(
                    f"{field_name} must be an integer"
                )

        execution_fields = (
            "started_at_ns",
            "monotonic_start_ns",
            "monotonic_end_ns",
        )

        for field_name in execution_fields:
            val = getattr(self, field_name)

            if self.outcome == Outcome.SCHEDULER_MISSED:
                if val is not None:
                    raise ValueError(
                        f"{field_name} must be None for missed probes"
                    )

            elif not _is_strict_int(val):
                raise ValueError(
                    f"{field_name} must be an integer"
                )

        if self.outcome == Outcome.SCHEDULER_MISSED:
            if self.latency_ms is not None:
                raise ValueError(
                    "Missed probes cannot have latency measurements"
                )

        if self.seq_id < 0:
            raise ValueError("seq_id cannot be negative")

        if self.expected_interval_ms <= 0:
            raise ValueError(
                "expected_interval_ms must be greater than zero"
            )

        if self.timeout_ms <= 0:
            raise ValueError(
                "timeout_ms must be greater than zero"
            )

        if self.outcome != Outcome.SCHEDULER_MISSED:
            if self.monotonic_end_ns < self.monotonic_start_ns:
                raise ValueError(
                    "monotonic_end_ns cannot be less than "
                    "monotonic_start_ns"
                )

        if self.destination_port is not None:
            if not _is_strict_int(self.destination_port):
                raise ValueError(
                    "destination_port must be an integer or None"
                )

            if not 1 <= self.destination_port <= 65535:
                raise ValueError(
                    "destination_port must be between 1 and 65535"
                )

        if self.latency_ms is not None:
            if not _is_strict_number(self.latency_ms):
                raise ValueError(
                    "latency_ms must be an int, float, or None"
                )

            if not math.isfinite(self.latency_ms) or self.latency_ms < 0:
                raise ValueError(
                    "latency_ms must be finite and non-negative"
                )

        for field_name in self._OPTIONAL_STR_FIELDS:
            val = getattr(self, field_name)

            if val is not None and type(val) is not str:
                raise ValueError(
                    f"{field_name} must be a string or None"
                )

        if self.outcome == Outcome.MEASUREMENT_ERROR and not (
            self.measurement_error and self.measurement_error.strip()
        ):
            raise ValueError(
                "measurement_error is required when "
                "outcome is MEASUREMENT_ERROR"
            )

    @property
    def duration_ms(self) -> Optional[float]:
        if (
            self.monotonic_start_ns is None
            or self.monotonic_end_ns is None
        ):
            return None

        return (
            self.monotonic_end_ns - self.monotonic_start_ns
        ) / 1_000_000

    @property
    def scheduling_delay_ms(self) -> Optional[float]:
        if self.started_at_ns is None:
            return None

        return (
            self.started_at_ns - self.scheduled_at_ns
        ) / 1_000_000

    def to_dict(self) -> dict[str, Any]:
        data = asdict(self)

        data["protocol"] = self.protocol.value
        data["outcome"] = self.outcome.value
        data["missed_reason"] = (
            self.missed_reason.value
            if self.missed_reason is not None
            else None
        )


        for name in self._NS_FIELDS:
            if data[name] is not None:
                data[name] = str(data[name])

        data["duration_ms"] = self.duration_ms
        data["scheduling_delay_ms"] = self.scheduling_delay_ms

        return data

    def to_json(self) -> str:
        return json.dumps(
            self.to_dict(),
            allow_nan=False,
        )

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "Observation":
        payload = dict(data)

        payload.pop("duration_ms", None)
        payload.pop("scheduling_delay_ms", None)

        for field_name in cls._NS_FIELDS:
            if field_name in payload and payload[field_name] is not None:
                payload[field_name] = _parse_strict_int(
                    payload[field_name],
                    field_name,
                )

        if "protocol" in payload and payload["protocol"] is not None:
            if type(payload["protocol"]) is not Protocol:
                try:
                    payload["protocol"] = Protocol(payload["protocol"])
                except ValueError as exc:
                    raise ValueError(
                        f"Invalid protocol: {payload['protocol']!r}"
                    ) from exc

        if "outcome" in payload and payload["outcome"] is not None:
            if type(payload["outcome"]) is not Outcome:
                try:
                    payload["outcome"] = Outcome(payload["outcome"])
                except ValueError as exc:
                    raise ValueError(
                        f"Invalid outcome: {payload['outcome']!r}"
                    ) from exc

            if payload.get("missed_reason") is not None:
                payload["missed_reason"] = MissedReason(
                payload["missed_reason"]
            )

        return cls(**payload)

    @classmethod
    def from_json(cls, payload: str) -> "Observation":
        def _reject_non_standard_constant(token: str) -> Any:
            raise ValueError(
                f"Non-standard JSON constant not allowed: {token}"
            )

        parsed = json.loads(
            payload,
            parse_constant=_reject_non_standard_constant,
        )

        if not isinstance(parsed, dict):
            raise ValueError("JSON payload must decode to an object")

        return cls.from_dict(parsed)