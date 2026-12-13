export type Outcome =
  | 'success'
  | 'timeout'
  | 'refused'
  | 'unreachable'
  | 'invalid_response'
  | 'measurement_error'
  | 'scheduler_missed'

export type OperationalState =
  | 'HEALTHY'
  | 'DEGRADED'
  | 'FAILED'
  | 'UNKNOWN'

export type ChangeMethod =
  | 'fixed'
  | 'adaptive'
  | 'statistical'

export type RecoveryType =
  | 'full_recovery'
  | 'partial_recovery'
  | 'performance_recovery'

export interface Dataset {
  name: string
  size_bytes: number
}

export interface StreamIdentity {
  agent_id: string
  session_id: string
  stream_id: string
}

export interface Observation extends StreamIdentity {
  observation_id: string
  seq_id: number
  scheduled_at_ns: string
  started_at_ns: string | null
  monotonic_start_ns: string | null
  monotonic_end_ns: string | null
  expected_interval_ms: number
  destination: string
  protocol: string
  outcome: Outcome
  timeout_ms: number
  latency_ms: number | null
  resolved_ip: string | null
  source_iface: string | null
  destination_port: number | null
  measurement_error: string | null
  missed_reason: string | null
  duration_ms: number | null
  scheduling_delay_ms: number | null
}

export interface ObservationResponse {
  dataset: string
  total: number
  observations: Observation[]
}

export interface AnalysisConfiguration {
  latency_threshold_ms: number
  change_window: number
  change_method: ChangeMethod
}

export interface Integrity extends StreamIdentity {
  stored_records: number
  unique_slots: number
  expected_slots: number
  duplicate_slots: number
  missing_slots: number
  duplicate_ids: number
  sequence_valid: boolean
}

export interface Reliability extends StreamIdentity {
  protocol: string
  destination: string
  scheduled: number
  successful: number
  timeouts: number
  refused: number
  unreachable: number
  invalid_responses: number
  measurement_errors: number
  scheduler_missed: number
  executed: number
  valid_measurements: number
  observed_success_rate: number | null
  measurement_coverage: number
  success_lower_bound: number
  success_upper_bound: number
}

export interface Latency extends StreamIdentity {
  protocol: string
  destination: string
  samples: number
  minimum_ms: number | null
  maximum_ms: number | null
  mean_ms: number | null
  median_ms: number | null
  sd_ms: number | null
  mad_ms: number | null
  iqr_ms: number | null
  p95_ms: number | null
  p99_ms: number | null
  p95_support: string
  p99_support: string
}

export interface StateDistribution extends StreamIdentity {
  total_slots: number
  healthy: number
  degraded: number
  failed: number
  unknown: number
  healthy_ratio: number
  degraded_ratio: number
  failed_ratio: number
  unknown_ratio: number
}

export interface StateRun extends StreamIdentity {
  run_id: number
  state: OperationalState
  start_seq: number
  end_seq: number
  slots: number
  scheduled_span_ms: number
}

export interface FailureSummary extends StreamIdentity {
  total_runs: number
  failure_runs: number
  healthy_runs: number
  degraded_runs: number
  unknown_runs: number
  longest_failure_slots: number
  longest_failure_span_ms: number
  mean_failure_slots: number | null
}

export interface Recovery extends StreamIdentity {
  previous_seq: number
  seq_id: number
  previous_state: OperationalState
  state: OperationalState
  recovery_type: RecoveryType
  scheduled_at_ns: string
  latency_ms: number
}

export interface Dependence extends StreamIdentity {
  segment_id: number
  start_seq: number
  end_seq: number
  samples: number
  lag1_autocorrelation: number | null
  effective_sample_size: number | null
  effective_sample_size_pct: number | null
  stationarity_verified: boolean
}

export interface ChangePoint extends StreamIdentity {
  segment_id: number
  seq_id: number
  scheduled_at_ns: string
  before_mean_ms: number
  after_mean_ms: number
  change_ms: number
  direction: 'increase' | 'decrease'
  method: ChangeMethod
}

export interface AnalysisResult {
  configuration: AnalysisConfiguration
  integrity: Integrity[]
  reliability: Reliability[]
  latency: Latency[]
  operational_states: StateDistribution[]
  state_runs: StateRun[]
  failure_summary: FailureSummary[]
  recoveries: Recovery[]
  dependence: Dependence[]
  change_points: ChangePoint[]
}