from pathlib import Path
from collector.models import Observation


def append_observation(
    path: Path,
    observation: Observation
) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)

    with path.open("a", encoding="utf-8") as file:
        file.write(observation.to_json() + "\n")


def read_observations(path: Path) -> list[Observation]:
    observations = []

    with path.open("r", encoding="utf-8") as file:
        for line_number, line in enumerate(file, start=1):
            line = line.strip()

            if not line:
                continue

            try:
                observation = Observation.from_json(line)
                observations.append(observation)
            except (ValueError, TypeError) as exc:
                raise ValueError(
                    f"Invalid observation in {path}, "
                    f"line {line_number}: {exc}"
                ) from exc

    return observations