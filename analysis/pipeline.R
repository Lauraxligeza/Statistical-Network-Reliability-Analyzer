source("analysis/reliability.R")
source("analysis/latency_metrics.R")
source("analysis/operational_states.R")
source("analysis/state_runs.R")
source("analysis/recovery.R")
source("analysis/dependence.R")
source("analysis/change_detection.R")
source("analysis/validate_observations.R")

analyse_network <- function(
    path,
    latency_threshold_ms = 50,
    change_window = 100,
    change_method = "statistical"
) {
    observations <- read_observations(path)

    if (nrow(observations) == 0) {
        stop("No observations available")
    }

    integrity <- validate_observations(observations)

    if (!all(integrity$sequence_valid)) {
        stop("Observation sequence integrity validation failed")
    }

    list(
        configuration = list(
            latency_threshold_ms = latency_threshold_ms,
            change_window = change_window,
            change_method = change_method
        ),

        integrity = integrity,

        reliability = calculate_reliability(observations),

        latency = calculate_latency(observations),

        operational_states = summarise_states(
            observations, latency_threshold_ms
        ),

        state_runs = detect_state_runs(
            observations, latency_threshold_ms
        ),

        failure_summary = summarise_failure_runs(
            observations, latency_threshold_ms
        ),

        recoveries = detect_recoveries(
            observations, latency_threshold_ms
        ),

        dependence = calculate_dependence(observations),

        change_points = calculate_change_points(
            observations,
            window = change_window,
            method = change_method
        )
    )
}