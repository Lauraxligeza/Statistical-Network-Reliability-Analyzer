.libPaths(c("~/R/library", .libPaths()))

library(jsonlite)
library(dplyr)

read_observations <- function(path) {
    connection <- file(path, open = "r")
    on.exit(close(connection))

    observations <- stream_in(connection, verbose = FALSE)

    if (!"missed_reason" %in% names(observations)) {
        observations$missed_reason <- NA_character_
    }

    observations <- observations %>%
        mutate(
            across(
                c(
                    scheduled_at_ns,
                    started_at_ns,
                    monotonic_start_ns,
                    monotonic_end_ns,
                    resolved_ip,
                    source_iface,
                    measurement_error,
                    missed_reason
                ),
                as.character
            ),
            across(
                c(
                    latency_ms,
                    duration_ms,
                    scheduling_delay_ms
                ),
                as.numeric
            ),
            destination_port = as.integer(destination_port)
        ) %>%
        arrange(agent_id, session_id, stream_id, seq_id)

    return(observations)
}