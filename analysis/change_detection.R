source("analysis/import_observations.R")

consolidate_candidates <- function(x, candidates,
                                   window = 10,
                                   min_separation = window) {
    if (length(candidates) == 0) {
        return(integer(0))
    }

    scores <- sapply(candidates, function(i) {
        before <- x[(i - window):(i - 1)]
        after <- x[i:(i + window - 1)]

        abs(mean(after) - mean(before))
    })

    selected <- integer(0)
    ranked <- candidates[order(scores, decreasing = TRUE)]

    for (candidate in ranked) {
        if (length(selected) == 0 ||
            all(abs(candidate - selected) >= min_separation)) {
            selected <- c(selected, candidate)
        }
    }

    sort(selected)
}

detect_changes <- function(x, window = 100,
                           method = "statistical",
                           threshold = 20,
                           k = 3,
                           critical = 4,
                           min_effect = 1) {

    stopifnot(
        is.numeric(x),
        all(is.finite(x)),
        length(window) == 1,
        is.finite(window),
        window >= 2,
        window == floor(window),
        method %in% c("fixed", "adaptive", "statistical")
    )

    if (length(x) < 2 * window) {
        return(integer(0))
    }

    candidates <- integer(0)

    for (i in seq.int(window + 1, length(x) - window + 1)) {
        before <- x[(i - window):(i - 1)]
        after <- x[i:(i + window - 1)]

        effect <- abs(mean(after) - mean(before))

        detected <- switch(
            method,

            fixed = effect > threshold,

            adaptive = effect > max(
                k * max(mad(before), mad(after)),
                min_effect
            ),

            statistical = {
                se <- sqrt(
                    estimate_mean_variance(before) +
                    estimate_mean_variance(after)
                )

                score <- effect / max(se, 1e-9)

                score >= critical && effect >= min_effect
            }
        )

        if (detected) {
            candidates <- c(candidates, i)
        }
    }

    consolidate_candidates(x, candidates, window)
}

calculate_change_points <- function(observations,
                                    window = 100,
                                    method = "statistical") {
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
        group_by(agent_id, session_id, stream_id, segment_id) %>%
        group_modify(~ {
            x <- .x$latency_ms

            points <- detect_changes(
                x,
                window = window,
                method = method
            )

            before_means <- vapply(points, function(i) {
                mean(x[(i - window):(i - 1)])
            }, numeric(1))

            after_means <- vapply(points, function(i) {
                mean(x[i:(i + window - 1)])
            }, numeric(1))

            tibble(
                seq_id = .x$seq_id[points],
                scheduled_at_ns = .x$scheduled_at_ns[points],
                before_mean_ms = before_means,
                after_mean_ms = after_means,
                change_ms = after_means - before_means,
                direction = ifelse(
                    after_means > before_means,
                    "increase",
                    "decrease"
                ),
                method = rep(method, length(points))
            )
        }) %>%
        ungroup()
}

estimate_mean_variance <- function(x) {
    n <- length(x)

    if (n < 3 || var(x) == 0) {
        return(var(x) / n)
    }

    rho <- as.numeric(
        acf(x, lag.max = 1, plot = FALSE)$acf[2]
    )

    rho <- max(0, min(rho, 0.99))

    lags <- seq_len(n - 1)

    adjustment <- 1 + 2 * sum(
        (1 - lags / n) * rho^lags
    )

    var(x) / n * adjustment
}