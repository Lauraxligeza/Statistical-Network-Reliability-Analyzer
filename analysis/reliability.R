source("analysis/import_observations.R")

safe_ratio <- function(numerator, denominator) {
    if (denominator == 0) {
        return(NA_real_)
    }

    numerator / denominator
}

calculate_reliability <- function(observations) {
    observations %>%
        group_by(agent_id, session_id, stream_id, protocol, destination) %>%
        summarise(
            scheduled = n(),
            successful = sum(outcome == "success"),
            timeouts = sum(outcome == "timeout"),
            refused = sum(outcome == "refused"),
            unreachable = sum(outcome == "unreachable"),
            invalid_responses = sum(outcome == "invalid_response"),
            measurement_errors = sum(outcome == "measurement_error"),
            scheduler_missed = sum(outcome == "scheduler_missed"),

            executed = scheduled - scheduler_missed,

            valid_measurements = executed - measurement_errors,

            observed_success_rate = safe_ratio(
                successful, valid_measurements
            ),

            measurement_coverage = safe_ratio(
                valid_measurements, scheduled
            ),

            success_lower_bound = safe_ratio(
                successful, scheduled
            ),

            success_upper_bound = safe_ratio(
                successful + scheduler_missed + measurement_errors,
                scheduled
            ),

            .groups = "drop"
        )
}