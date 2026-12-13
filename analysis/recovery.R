source("analysis/operational_states.R")

detect_recoveries <- function(observations, latency_threshold_ms = 50) {
    classify_states(observations, latency_threshold_ms) %>%
        group_by(agent_id, session_id, stream_id) %>%
        arrange(seq_id, .by_group = TRUE) %>%
        mutate(
            previous_state = lag(state),
            previous_seq = lag(seq_id),

            recovery_type = case_when(
                seq_id != previous_seq + 1L ~ NA_character_,

                previous_state == "FAILED" &
                    state == "HEALTHY" ~ "full_recovery",

                previous_state == "FAILED" &
                    state == "DEGRADED" ~ "partial_recovery",

                previous_state == "DEGRADED" &
                    state == "HEALTHY" ~ "performance_recovery",

                TRUE ~ NA_character_
            )
        ) %>%
        filter(!is.na(recovery_type)) %>%
        select(
            agent_id,
            session_id,
            stream_id,
            previous_seq,
            seq_id,
            previous_state,
            state,
            recovery_type,
            scheduled_at_ns,
            latency_ms
        ) %>%
        ungroup()
}