source("analysis/import_observations.R")

safe_stat <- function(x, fn) {
    if (length(x) == 0) {
        return(NA_real_)
    }

    fn(x)
}
quantile_support <- function(n, p) {
    support <- n * min(p, 1 - p)

    if (support < 1) {
        return("insufficient")
    }

    if (support < 20) {
        return("limited")
    }

    "adequate"
}
calculate_latency <- function(observations) {
    observations %>%
        group_by(agent_id, session_id, stream_id, protocol, destination) %>%
        summarise(
            samples = sum(outcome == "success" & is.finite(latency_ms)),

            values = list(
                latency_ms[outcome == "success" & is.finite(latency_ms)]
            ),

            minimum_ms = safe_stat(values[[1]], min),
            maximum_ms = safe_stat(values[[1]], max),
            mean_ms = safe_stat(values[[1]], mean),
            median_ms = safe_stat(values[[1]], median),
            sd_ms = safe_stat(values[[1]], sd),
            mad_ms = safe_stat(values[[1]], mad),
            iqr_ms = safe_stat(values[[1]], IQR),

            p95_ms = safe_stat(
                values[[1]],
                function(x) quantile(x, 0.95, names = FALSE)
            ),

            p99_ms = safe_stat(
                values[[1]],
                function(x) quantile(x, 0.99, names = FALSE)
            ),

            p95_support = quantile_support(samples, 0.95),
            p99_support = quantile_support(samples, 0.99),

            .groups = "drop"
        ) %>%
        select(-values)
}