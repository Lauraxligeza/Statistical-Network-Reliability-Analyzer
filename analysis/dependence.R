source("analysis/import_observations.R")

estimate_effective_sample_size <- function(x) {
    if (!is.numeric(x) || any(!is.finite(x))) {
        stop("x must contain finite numeric observations")
    }

    n <- length(x)

    if (n < 3L || sd(x) == 0) {
        rho1 <- NA_real_
        ess <- NA_real_
    } else {
        rho1 <- as.numeric(
            acf(x, lag.max = 1, plot = FALSE)$acf[2]
        )

        ess <- n * (1 - rho1) / (1 + rho1)
    }

    list(
        nominal_sample_size = n,
        lag1_autocorrelation = rho1,
        effective_sample_size = ess,
        effective_sample_size_pct = if (n > 0) {
            100 * ess / n
        } else {
            NA_real_
        },
        method = "AR1 approximation",
        stationarity_verified = FALSE
    )
}

calculate_dependence <- function(observations) {
    observations %>%
        group_by(agent_id, session_id, stream_id) %>%
        arrange(seq_id, .by_group = TRUE) %>%
        mutate(
            valid_latency = outcome == "success" &
                is.finite(latency_ms),

            new_segment = row_number() == 1 |
                valid_latency != lag(valid_latency, default = FALSE) |
                seq_id != lag(seq_id, default = -1L) + 1L,

            segment_id = cumsum(new_segment)
        ) %>%
        filter(valid_latency) %>%
        group_by(
            agent_id,
            session_id,
            stream_id,
            segment_id
        ) %>%
        summarise(
            start_seq = min(seq_id),
            end_seq = max(seq_id),
            samples = n(),

            result = list(
                estimate_effective_sample_size(latency_ms)
            ),

            lag1_autocorrelation =
                result[[1]]$lag1_autocorrelation,

            effective_sample_size =
                result[[1]]$effective_sample_size,

            effective_sample_size_pct =
                result[[1]]$effective_sample_size_pct,

            stationarity_verified = FALSE,

            .groups = "drop"
        ) %>%
        select(-result)
}