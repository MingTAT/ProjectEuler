"""Capture the Java branch decisions, with the original source tree kept read-only."""
import argparse
import json
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ORIGINAL = ROOT / "project_code" / "Scheduling Algorithms"
DEST = ROOT / "docs" / "archive.js"
LOG = ROOT / "docs" / "java-replay.txt"


def capture(source):
    sources = sorted((source / "src/com/rts/scheduling").glob("*.java"))
    main = sorted((source / "Input").glob("input*.txt"), key=lambda p: int(re.search(r"input(\d+)", p.name)[1]))
    extra = sorted((source / "InputFiles").glob("input*.txt"))
    if (len(main), len(extra), len(sources)) != (20, 21, 5):
        raise ValueError("Use the full original Java tree with Input, InputFiles and src")
    cases = [path.relative_to(source).as_posix() for path in main + extra]
    compiler = ["javac"] if shutil.which("javac") else [
        "java", "-m", "jdk.compiler/com.sun.tools.javac.Main"]
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        (folder / "log").mkdir()
        for name in ["Input", "InputFiles"]:
            shutil.copytree(source / name, folder / name)
        subprocess.run([*compiler, "-encoding", "UTF-8", "-d", tmp, *sources,
                        ROOT / "tools/Replay.java"], cwd=tmp, check=True)
        return subprocess.check_output(["java", "-cp", tmp, "com.rts.scheduling.Replay",
                                        *cases], cwd=tmp, text=True)


def build(stdout, source):
    files = {}
    for line_no, line in enumerate(stdout.splitlines(), 1):
        if line.startswith(("Input/", "InputFiles/")):
            path, algo, ok = line.split()
            lines = (source / path).read_text().splitlines()
            tasks = [list(map(int, row.split())) for row in lines[2:]]
            assert int(lines[1]) == len(tasks)
            record = files.setdefault(path, dict(file=path, cpu=int(lines[0]), tasks=tasks))
            lanes = []
            record[algo[5:]] = dict(ok=ok == "true", lanes=lanes, line=line_no)
        elif line.startswith("Processor"):
            lanes.append([int(x) for x in re.findall(r"T(\d+)\[", line)])
        else:
            raise ValueError(f"Unrecognized Java output line {line_no}")
    assert len(files) == 41
    unique = {}
    for filename, item in files.items():
        key = json.dumps([item["cpu"], item["tasks"]])
        canonical = unique.setdefault(key, item)
        if canonical != item:
            canonical.setdefault("also", []).append(filename)
        for policy in ("EDF", "LLF", "A"):
            run = item[policy]
            assert len(run["lanes"]) == item["cpu"]
            ids = [t for lane in run["lanes"] for t in lane]
            assert len(set(ids)) == len(ids)
            assert run["ok"] == (len(ids) == len(item["tasks"]))
            assert canonical[policy]["ok"] == run["ok"]
            assert canonical[policy]["lanes"] == run["lanes"]
            for lane in run["lanes"]:
                clock = 0
                for tid in lane:
                    release, cost, deadline = item["tasks"][tid-1]
                    clock = max(clock, release) + cost
                    assert clock <= deadline, (filename, policy, tid)
    assert len(unique) == 24
    rows = [f'  "{k}": {json.dumps(v, separators=(",", ":"))}' for k, v in enumerate(unique.values(), 1)]
    return ("// Generated from the archived Java scheduler. See tools/replay.py.\n"
            "const Archive = {\n" + ",\n".join(rows) +
            '\n};\nif (typeof module !== "undefined") module.exports = Archive;\n')


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true")
    parser.add_argument("--source", type=Path, default=ORIGINAL)
    args = parser.parse_args()
    source = args.source.resolve()
    transcript = capture(source)
    generated = build(transcript, source)
    if args.write:
        DEST.write_text(generated)
        LOG.write_text(transcript)
    elif generated != DEST.read_text() or transcript != LOG.read_text():
        parser.error("Archive mismatch. Inspect the differences before running with --write.")
    print("41 input files, 24 distinct workloads, 123 Java runs verified.")
