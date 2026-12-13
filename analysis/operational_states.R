source("analysis/import_observations.R")

classify_states <- function(observations, latency_threshold_ms = 50) {
    stopifnot(
        is.numeric(latency_threshold_ms),
        length(latency_threshold_ms) == 1,
        is.finite(latency_threshold_ms),
        latency_threshold_ms > 0
    )

    observations %>%
        mutate(
            state = case_when(
                outcome == "success" &
                    is.finite(latency_ms) &
                    latency_ms > latency_threshold_ms ~ "DEGRADED",

                outcome == "success" &
                    is.finite(latency_ms) ~ "HEALTHY",

                outcome %in% c(
                    "timeout",
                    "refused",
                    "unreachable",
                    "invalid_response"
                ) ~ "FAILED",

                TRUE ~ "UNKNOWN"
            )
        )
}

summarise_states <- function(observations, latency_threshold_ms = 50) {
    classify_states(observations, latency_threshold_ms) %>%
        group_by(agent_id, session_id, stream_id) %>%
        summarise(
            total_slots = n(),

            healthy = sum(state == "HEALTHY"),
            degraded = sum(state == "DEGRADED"),
            failed = sum(state == "FAILED"),
            unknown = sum(state == "UNKNOWN"),

            healthy_ratio = healthy / total_slots,
            degraded_ratio = degraded / total_slots,
            failed_ratio = failed / total_slots,
            unknown_ratio = unknown / total_slots,

            .groups = "drop"
        )
}