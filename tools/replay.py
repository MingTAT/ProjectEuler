"""Regenerate or verify the browser's read-only 2016 traces using the archived Java code."""
import json
import re
import shutil
import subprocess
import tempfile
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
ORIGINAL = ROOT / "project_code" / "Scheduling Algorithms"
DEST = ROOT / "docs" / "archive.js"


def capture():
    sources = sorted((ORIGINAL / "src/com/rts/scheduling").glob("*.java"))
    cases = sorted(path.relative_to(ORIGINAL).as_posix()
                   for path in (ORIGINAL / "Input").glob("input*.txt"))
    assert len(cases) == 20 and len(sources) == 5
    compiler = ["javac"] if shutil.which("javac") else [
        "java", "-m", "jdk.compiler/com.sun.tools.javac.Main"]
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        (folder / "log").mkdir()
        shutil.copytree(ORIGINAL / "Input", folder / "Input")
        subprocess.run([*compiler, "-encoding", "UTF-8", "-d", tmp, *sources,
                        ROOT / "tools/Replay.java"], cwd=tmp, check=True)
        return subprocess.check_output(["java", "-cp", tmp, "com.rts.scheduling.Replay",
                                        *cases], cwd=tmp, text=True)


def build(stdout):
    records = {}
    for line in stdout.splitlines():
        if line.startswith("Input/"):
            path, algo, ok = line.split()
            lines = (ORIGINAL / path).read_text().splitlines()
            tasks = [list(map(int, row.split())) for row in lines[2:]]
            assert int(lines[1]) == len(tasks)
            key = int(re.search(r"input(\d+)", path)[1])
            record = records.setdefault(key, dict(file=path, cpu=int(lines[0]), tasks=tasks))
            lanes = []
            record[algo[5:]] = dict(ok=ok == "true", lanes=lanes)
        elif line.startswith("Processor"):
            lanes.append([int(x) for x in re.findall(r"T(\d+)\[", line)])
    assert len(records) == 20
    for item in records.values():
        for policy in ("EDF", "LLF", "A"):
            run = item[policy]
            assert len(run["lanes"]) == item["cpu"]
            ids = [t for lane in run["lanes"] for t in lane]
            assert len(set(ids)) == len(ids)
            assert run["ok"] == (len(ids) == len(item["tasks"]))
            for lane in run["lanes"]:
                clock = 0
                for tid in lane:
                    release, cost, deadline = item["tasks"][tid-1]
                    clock = max(clock, release) + cost
                    assert clock <= deadline
    rows = [f'  "{k}": {json.dumps(v, separators=(",", ":"))}' for k, v in sorted(records.items())]
    return ("// Generated from the archived Java scheduler. See tools/replay.py.\n"
            "const Archive = {\n" + ",\n".join(rows) +
            '\n};\nif (typeof module !== "undefined") module.exports = Archive;\n')


if __name__ == "__main__":
    generated = build(capture())
    if sys.argv[1:] == ["--write"]:
        DEST.write_text(generated)
    elif generated != DEST.read_text():
        sys.exit("Archive mismatch. Inspect the differences before running with --write.")
    print("20 original inputs, 60 Java runs verified.")
