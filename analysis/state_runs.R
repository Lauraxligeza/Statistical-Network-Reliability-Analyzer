source("analysis/operational_states.R")

detect_state_runs <- function(observations, latency_threshold_ms = 50) {
    classify_states(observations, latency_threshold_ms) %>%
        group_by(agent_id, session_id, stream_id) %>%
        arrange(seq_id, .by_group = TRUE) %>%
        mutate(
            new_run = row_number() == 1 |
                state != lag(state, default = "") |
                seq_id != lag(seq_id, default = -1L) + 1L,

            run_id = cumsum(new_run)
        ) %>%
        group_by(agent_id, session_id, stream_id, run_id, state) %>%
        summarise(
            start_seq = min(seq_id),
            end_seq = max(seq_id),
            slots = n(),
            scheduled_span_ms = sum(
                head(expected_interval_ms, -1)
            ),
            .groups = "drop"
        )
}

summarise_failure_runs <- function(observations, latency_threshold_ms = 50) {
    detect_state_runs(observations, latency_threshold_ms) %>%
        group_by(agent_id, session_id, stream_id) %>%
        summarise(
            total_runs = n(),
            failure_runs = sum(state == "FAILED"),
            healthy_runs = sum(state == "HEALTHY"),
            degraded_runs = sum(state == "DEGRADED"),
            unknown_runs = sum(state == "UNKNOWN"),

            longest_failure_slots = max(
                c(0, slots[state == "FAILED"])
            ),

            longest_failure_span_ms = max(
                c(0, scheduled_span_ms[state == "FAILED"])
            ),

            mean_failure_slots = if (any(state == "FAILED")) {
                mean(slots[state == "FAILED"])
            } else {
                NA_real_
            },

            .groups = "drop"
        )
}