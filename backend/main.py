from pathlib import Path
import json
import subprocess
from collector.storage import read_observations

from fastapi import FastAPI, HTTPException

ROOT_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT_DIR / "data"

app = FastAPI(
    title="Statistical Network Reliability Analyzer",
    description="Network measurement and statistical reliability analysis API",
    version="0.1.0"
)


@app.get("/api/health")
def health():
    return {
        "status": "online",
        "version": "0.1.0"
    }


@app.get("/api/datasets")
def list_datasets():
    return [
        {
            "name": path.name,
            "size_bytes": path.stat().st_size
        }
        for path in sorted(DATA_DIR.glob("*.jsonl"))
        if path.is_file() and not path.is_symlink()
    ]


@app.get("/api/datasets/{filename}")
def get_dataset(filename: str):
    if Path(filename).name != filename:
        raise HTTPException(400, "Invalid filename")

    path = DATA_DIR / filename

    if path.suffix != ".jsonl":
        raise HTTPException(400, "Unsupported file format")

    if path.is_symlink() or not path.is_file():
        raise HTTPException(404, "Dataset not found")

    return {
        "name": path.name,
        "size_bytes": path.stat().st_size
    }

@app.get("/api/analyse/{filename}")
def analyse_dataset(
    filename: str,
    latency_threshold: float = 50,
    change_window: int = 100,
    change_method: str = "statistical"
):
    get_dataset(filename)

    if not 0 < latency_threshold <= 60000:
        raise HTTPException(400, "Invalid latency threshold")

    if not 2 <= change_window <= 10000:
        raise HTTPException(400, "Invalid change window")

    if change_method not in ("fixed", "adaptive", "statistical"):
        raise HTTPException(400, "Invalid change detection method")

    path = DATA_DIR / filename

    command = [
        "Rscript",
        str(ROOT_DIR / "analysis/export_analysis.R"),
        str(path),
        str(latency_threshold),
        str(change_window),
        change_method
    ]

    try:
        result = subprocess.run(
            command,
            cwd=ROOT_DIR,
            capture_output=True,
            text=True,
            timeout=60,
            check=True
        )

        return json.loads(result.stdout)

    except subprocess.TimeoutExpired:
        raise HTTPException(504, "Analysis timed out")

    except FileNotFoundError:
        raise HTTPException(503, "R runtime unavailable")

    except subprocess.CalledProcessError:
        raise HTTPException(500, "Statistical analysis failed")

    except json.JSONDecodeError:
        raise HTTPException(500, "Invalid statistical engine response")

@app.get("/api/observations/{filename}")
def get_observations(filename: str):
    get_dataset(filename)

    try:
        observations = read_observations(DATA_DIR / filename)
    except (ValueError, OSError):
        raise HTTPException(500, "Unable to read observations")

    observations.sort(
        key=lambda o: (
            o.agent_id,
            o.session_id,
            o.stream_id,
            o.seq_id
        )
    )

    return {
        "dataset": filename,
        "total": len(observations),
        "observations": [
            observation.to_dict()
            for observation in observations
        ]
    }