lines <- readLines("lab/latency-persistent.txt")
matches <- grep("time=", lines, value = TRUE)

latency <- as.numeric(
    sub(".*time=([0-9.]+).*", "\\1", matches)
)

latency <- latency[is.finite(latency) & latency >= 0]

if (length(latency) < 2) {
    stop("Insufficient valid latency measurements")
}

assess_quantile_support <- function(n, p) {
    if (!is.numeric(n) || length(n) != 1L ||
        !is.finite(n) || n < 0 || n %% 1 != 0) {
        stop("n must be a non-negative integer")
    }

    if (!is.numeric(p) || length(p) != 1L ||
        !is.finite(p) || p <= 0 || p >= 1) {
        stop("p must be a probability strictly between 0 and 1")
    }

    tail_prob <- min(p, 1 - p)
    expected_tail_obs <- n * tail_prob
    required_n <- 20 / tail_prob

    tolerance <- 1e-10

    min_sample_size_20 <- ceiling(
        required_n - tolerance
    )

    classification <- if (expected_tail_obs < 1 - tolerance) {
        "INSUFFICIENT"
    } else if (expected_tail_obs < 20 - tolerance) {
        "LIMITED"
    } else {
        "ADEQUATE"
    }

    list(
        percentile = p * 100,
        sample_size = n,
        expected_tail_observations = expected_tail_obs,
        min_sample_size_for_20_tail_obs = min_sample_size_20,
        support_classification = classification
    )
}

n <- length(latency)
mean_val <- mean(latency)
median_val <- median(latency)
sd_val <- sd(latency)
var_val <- var(latency)
mad_val <- mad(latency)
iqr_val <- IQR(latency)

percentiles <- c(0.25, 0.75, 0.95, 0.99, 0.999)

quantiles_val <- quantile(
    latency,
    probs = percentiles,
    names = FALSE
)

cat("\n===== LATENCY STATISTICS =====\n\n")

cat(sprintf("Sample size: %d\n", n))
cat(sprintf("Mean: %.4f ms\n", mean_val))
cat(sprintf("Median: %.4f ms\n", median_val))
cat(sprintf("SD: %.4f ms\n", sd_val))
cat(sprintf("Variance: %.4f ms^2\n", var_val))
cat(sprintf("MAD: %.4f ms\n", mad_val))
cat(sprintf("IQR: %.4f ms\n", iqr_val))
cat(sprintf("Minimum: %.4f ms\n", min(latency)))
cat(sprintf("Maximum: %.4f ms\n", max(latency)))

cat("\n===== LATENCY PERCENTILES =====\n\n")

for (i in seq_along(percentiles)) {
    cat(sprintf(
        "P%g: %.4f ms\n",
        percentiles[i] * 100,
        quantiles_val[i]
    ))
}

cat("\n===== QUANTILE SUPPORT =====\n\n")

support_results <- do.call(
    rbind,
    lapply(percentiles, function(p) {
        result <- assess_quantile_support(n, p)

        data.frame(
            Percentile = paste0("P", result$percentile),
            Latency_ms = round(
                quantile(latency, p, names = FALSE), 4
            ),
            Sample_size = result$sample_size,
            Expected_tail = round(
                result$expected_tail_observations, 4
            ),
            Required_samples = result$min_sample_size_for_20_tail_obs,
            Support = result$support_classification
        )
    })
)

print(support_results, row.names = FALSE)

cat("\nSupport thresholds are provisional heuristics.\n")
cat("Temporal dependence has not yet been accounted for.\n")

cat("\n===== AUTOCORRELATION =====\n\n")

acf_result <- acf(
    latency,
    lag.max = 20,
    plot = FALSE
)

acf_table <- data.frame(
    Lag = as.numeric(acf_result$lag),
    Autocorrelation = round(
        as.numeric(acf_result$acf), 4
    )
)

print(acf_table, row.names = FALSE)

png("lab/latency-persistent-analysis.png",
    width = 1400, height = 1000, res = 120)

par(mfrow = c(2, 2))

plot(latency, type = "l",
     main = "Latency Time Series",
     xlab = "Observation", ylab = "RTT (ms)")

hist(latency, breaks = 30,
     main = "Latency Distribution",
     xlab = "RTT (ms)")

acf(latency, lag.max = 50,
    main = "Autocorrelation")

plot(ecdf(latency),
     main = "Empirical Cumulative Distribution",
     xlab = "RTT (ms)")

dev.off()

latency_diff <- diff(latency)

threshold <- 20

change_points <- which(abs(latency_diff) > threshold) + 1

cat("\n===== REGIME CHANGE DETECTION =====\n\n")

print(change_points)

segment_starts <- c(1, change_points)
segment_ends <- c(change_points - 1, length(latency))

segment_results <- do.call(
    rbind,
    lapply(seq_along(segment_starts), function(i) {
        values <- latency[segment_starts[i]:segment_ends[i]]

        data.frame(
            Segment = i,
            Start = segment_starts[i],
            End = segment_ends[i],
            Samples = length(values),
            Mean_ms = round(mean(values), 4),
            Median_ms = round(median(values), 4),
            SD_ms = round(sd(values), 4),
            MAD_ms = round(mad(values), 4),
            P95_ms = round(quantile(values, 0.95), 4),
            ACF_lag1 = round(
                acf(values, lag.max = 1, plot = FALSE)$acf[2], 4
            )
        )
    })
)

cat("\n===== SEGMENT ANALYSIS =====\n\n")
print(segment_results, row.names = FALSE)

global_mean <- mean(latency)

within_ss <- 0
between_ss <- 0

for (i in seq_along(segment_starts)) {
    values <- latency[segment_starts[i]:segment_ends[i]]
    segment_mean <- mean(values)

    within_ss <- within_ss +
        sum((values - segment_mean)^2)

    between_ss <- between_ss +
        length(values) * (segment_mean - global_mean)^2
}

total_ss <- sum((latency - global_mean)^2)

cat("\n===== VARIANCE DECOMPOSITION =====\n\n")

cat(sprintf("Total variance: %.6f ms^2\n",
            total_ss / (n - 1)))

cat(sprintf("Within-segment contribution: %.6f ms^2\n",
            within_ss / (n - 1)))

cat(sprintf("Between-segment contribution: %.6f ms^2\n",
            between_ss / (n - 1)))

cat(sprintf("Within-segment proportion: %.6f%%\n",
            100 * within_ss / total_ss))

cat(sprintf("Between-segment proportion: %.6f%%\n",
            100 * between_ss / total_ss))