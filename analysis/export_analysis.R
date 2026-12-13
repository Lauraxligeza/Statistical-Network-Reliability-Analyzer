source("analysis/pipeline.R")

args <- commandArgs(trailingOnly = TRUE)

if (length(args) < 1 || length(args) > 4) {
    stop("Usage: export_analysis.R <path> [threshold] [window] [method]")
}

path <- args[1]

latency_threshold <- if (length(args) >= 2) {
    as.numeric(args[2])
} else {
    50
}

change_window <- if (length(args) >= 3) {
    as.numeric(args[3])
} else {
    100
}

change_method <- if (length(args) >= 4) {
    args[4]
} else {
    "statistical"
}

results <- analyse_network(
    path,
    latency_threshold_ms = latency_threshold,
    change_window = change_window,
    change_method = change_method
)

cat(jsonlite::toJSON(
    results,
    dataframe = "rows",
    auto_unbox = TRUE,
    na = "null",
    null = "null",
    digits = NA,
    pretty = TRUE
))