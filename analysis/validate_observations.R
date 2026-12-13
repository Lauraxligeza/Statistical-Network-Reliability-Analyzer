source("analysis/import_observations.R")

validate_observations <- function(observations) {
    observations %>%
        group_by(agent_id, session_id, stream_id) %>%
        summarise(
            stored_records = n(),
            unique_slots = n_distinct(seq_id),
            expected_slots = max(seq_id) + 1,
            duplicate_slots = stored_records - unique_slots,
            missing_slots = expected_slots - unique_slots,
            duplicate_ids = n() - n_distinct(observation_id),
            sequence_valid = (
                duplicate_slots == 0 &
                missing_slots == 0 &
                duplicate_ids == 0
            ),
            .groups = "drop"
        )
}