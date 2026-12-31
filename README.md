# TimeLab — A Scheduling Playground

[**先自己排一关**](https://mingtat.github.io/ProjectEuler/challenge.html?lang=zh&case=15&v=20261231) · [**Play solo in English**](https://mingtat.github.io/ProjectEuler/challenge.html?lang=en&case=15&v=20261231) · [与算法比赛](https://mingtat.github.io/ProjectEuler/?lang=zh&v=20261231) · [2016 / 2026](https://mingtat.github.io/ProjectEuler/?lang=zh&v=20261231#archive)

Six jobs. Two cores. Six ticks. Both cores are busy the whole time, yet two jobs miss their deadlines. Can you fix the plan? If a level is impossible, prove it.

[![Case 15 starts with two late jobs, T5 and T6. Open the simulator.](docs/preview.svg)](https://mingtat.github.io/ProjectEuler/?v=20261231)

## Why is this in ProjectEuler?

2016 年的仓库里，EulerProjects 和调度实验是两个独立目录。TimeLab 用的是后者的原始输入，与 Project Euler 官方题库无关。这里延续的是自己解题的习惯。先找一组能按时完成的安排，或者给出无解的证明。再把十年前的程序和今天的算法放在一起，看看各自在哪些题上犯了错。

The [2016 snapshot](https://github.com/MingTAT/ProjectEuler/tree/2fc91402e55ba87a148a6ed53fcc954b37e6b479) contains both [EulerProjects](EulerProjects/) and a separate [Java scheduling experiment](project_code/Scheduling%20Algorithms). TimeLab turns the latter into 24 personal challenges independent of the official Project Euler problem set. [Scheduling.java](project_code/Scheduling%20Algorithms/src/com/rts/scheduling/Scheduling.java) credits Suresh Vadlakonda for development and Dr. Andrei for the algorithm described there. The 2026 simulator is a separate implementation.

[Learn the rules](https://mingtat.github.io/ProjectEuler/challenge.html?v=20261231#learn) · [Build a policy](https://mingtat.github.io/ProjectEuler/?v=20261231#workshop) · [Dispatch a crew](https://mingtat.github.io/ProjectEuler/resources.html?v=20261231)

## Start with a challenge

1. [Solve case 15 by hand](https://mingtat.github.io/ProjectEuler/challenge.html?v=20261231&case=15). Choose jobs for each tick. A feasible schedule earns a mark. If you suspect no schedule can work, submit an interval and prove that the required work exceeds the capacity of the cores. All 24 distinct original inputs have a checked answer of one kind or the other. Scores stay in this browser.
2. [Beat the scheduler](https://mingtat.github.io/ProjectEuler/?v=20261231). Drag jobs or move them with the arrows. A striped block shows late work. Select a block for its finish time. Try a different core count, edit jobs or add your own. The results table compares the same workload across every rule.
3. Pause at tick 1. Use **Intervene** to take a core offline, inject an urgent job or give T2 more work. Rewind to inspect the unchanged first tick. Try turning off preemption under **Rules**. A share link encodes the workload, rules, order and timed changes in the URL fragment. Only share public examples.

An extension becomes visible at its scheduled tick. A competing policy may already have finished that job. It receives the same extra work at that tick, with no waiting time charged for the gap. Editing a job's original duration instead changes the starting problem.

## Learn to predict the next tick

[Interactive lessons](https://mingtat.github.io/ProjectEuler/challenge.html#learn) ask you to predict the next job before revealing the decision. Try explaining how a long job blocks a short one, when a slice expires, or why the most urgent deadline and the tightest slack can point to different jobs. Open the exact lesson in the simulator and change one assumption.

## Two timelines

The clock follows the selected strategy. One revolution covers the full plan, starting at the top. Each ring is a core, starting with C1 on the outside. The colored arcs are scheduled jobs. The hand follows the replay cursor.

In case 15, select **Pin this plan**, then put T5 and T6 immediately after T2. With the initial settings, on-time completions rise from 4/6 to 6/6. Total waiting time falls from 14 ticks to 10. The comparison shows each completion tick and deadline, even if a job changes number after a deletion. Edited, new and removed jobs are marked separately. Different cases get separate totals without per-job comparisons.

A pin captures the full selected plan, including interventions, even if you pin halfway through replay. Restore brings the plan back. Undo reverses that restoration. Pins stay in memory until you reload or open a shared schedule, and are never included in a share link.

## What counts as a win?

Each input specifies a core count and jobs as integer triples of release time, work and absolute deadline. A job can migrate but cannot run on two cores at once. Finishing exactly at the deadline counts. There is no cost for a switch. One tick is the interval from t to t+1. Waiting time includes pauses, and utilization divides executed work by available core-ticks. Scores cover the entire plan even while the cursor is replaying its beginning.

| Rule | How it chooses |
| --- | --- |
| Your queue | Highest ready job in your order |
| EDF | Earliest absolute deadline |
| LLF | Least slack, computed as deadline minus current time minus remaining work |
| FCFS | Earliest arrival |
| SJF | Shortest ready job, without preemption |
| Round robin | FIFO with a configurable time slice, initially two ticks |
| SRTF | Shortest remaining work, using the example extension |
| Custom | Smallest weighted score, recalculated for each ready job |

Open **Rules** to change the three integer weights (0–9). The default score is `2 × slack + 1 × remaining work − 1 × time spent waiting`. Try `1 / 0 / 0` to reproduce LLF, `1 / 1 / 0` for EDF, or `0 / 0 / 1` to prioritize the longest wait. The challenge compares your queue against seven policies on punctuality, missed deadlines, average wait and core utilization.

Equal priorities favor earlier arrivals, then the smaller job number. The manual queue, EDF, LLF, SRTF and Custom can preempt on each tick. A lost core interrupts any policy. In round robin, arrivals at a quantum boundary queue before expired slices. Reordering during replay affects priority from that tick. Reordering at the beginning or end replaces the initial order and clears earlier priority changes.

## Reproduce the archive

[Compare 2016 with 2026](https://mingtat.github.io/ProjectEuler/?v=20261231#archive) on the same original input, even after editing your own run. The two archived directories contain 20 [Input](project_code/Scheduling%20Algorithms/Input) files and 21 [InputFiles](project_code/Scheduling%20Algorithms/InputFiles) files. Seventeen repeat an earlier workload. Each of the 24 cases links to its source files, Java implementation and replay output.

| Complete by every deadline | Java EDF | Java LLF | Java A | Modern EDF | Modern LLF |
|---|---:|---:|---:|---:|---:|
| 24 distinct workloads | 11 | 14 | 20 | 13 | 22 |

The archived Java code sorts once and assigns jobs in rotation. It stops at a rejected assignment. Algorithm A also tries swaps. The old timeline reconstructs the accepted lanes from the processor order and releases. The new EDF and LLF reconsider ready jobs each tick, allow preemption by default and complete late jobs. In [case 15](project_code/Scheduling%20Algorithms/Input/input15_EDFA.txt), Java LLF rejects work that modern LLF can finish on time. The old assignment rule and the new one answer different questions.

The [2016 log](project_code/Scheduling%20Algorithms/log/log.txt) is empty. [TestScheduling.java](project_code/Scheduling%20Algorithms/src/com/rts/scheduling/TestScheduling.java) disables logging. The [transcript](docs/java-replay.txt) records 123 fresh Java runs, three per input file. The original timing loop also carries accumulated times from one file to the next and divides each total by the run count of a single file. The new benchmark starts a fresh timer per workload and policy. Its milliseconds depend on the machine and runtime.

## Add a rule

[The workshop](https://mingtat.github.io/ProjectEuler/?v=20261231#workshop) runs all 24 workloads with the settings you choose. Adjust Custom without code. To contribute a new deterministic rule, add an entry to [policies.js](docs/policies.js). The shipped SRTF rule uses this interface.

```js
srtf: Object.freeze({
  name: ['Shortest remaining time', '最短剩余时间'],
  preempt: true,
  score: job => job.left
})
```

Use a unique key of 2–13 lowercase letters or digits beginning with a letter. Return a finite number. Lower scores dispatch first. The frozen snapshot includes `id`, `t`, `release`, `deadline`, `duration`, `left`, `waited`, `slack` and `cores`. Set `preempt` to false to keep running jobs in place while their core exists. Load only trusted source code. The page has no code editor or runtime evaluation of visitor input.

Add an expected schedule to [the tests](tests/lab.test.js). Registered policies appear in the simulator, the workshop, the shared archive tests and the CSV benchmark. Run these commands from the repository root with Node.js 20+, Python 3.10+ and JDK 17+.

```sh
node --test tests/*.test.js
node tools/benchmark.js 10 > results.csv
python3 tools/replay.py
```

The replay harness compiles the archived Java in a temporary directory and compares all outputs to [archive.js](docs/archive.js) and the transcript. It never executes the old binaries. Use `python3 tools/replay.py --write` only to regenerate the snapshots after reviewing any differences.

## Dispatch people and equipment

[Construction](https://mingtat.github.io/ProjectEuler/resources.html) · [Warehouse](https://mingtat.github.io/ProjectEuler/resources.html?scene=warehouse) · [Production line](https://mingtat.github.io/ProjectEuler/resources.html?scene=line)

Start with five people and five fictional jobs. Pin the current plan, mark one worker absent, delay the crane by two hours, or raise the cost of missing an inspection. Compare your order, earliest deadline first and all 120 priority orders. Open any assignment to change crew size, required trade, readiness, dependency, equipment, exclusive zone, duration, deadline or late penalty. Export the scenario as JSON and the dispatch as CSV for offline comparison.

Each job keeps its team from departure through completion. Reusing a worker adds transfer time for the group. A required specialist counts toward the crew. The shared machine and each designated zone are exclusive during work. Construction charges per started 24 hours of delay, the other scenes per hour. The search minimizes penalties within a fixed dispatch rule, then favors punctuality, shorter span and less travel. It does not search all possible start times or team assignments.

This is an educational prototype with whole-hour steps and no shifts, rest periods or site-specific safety checks. Use fictional or anonymized scenarios. Keep any company records and operating rules in private systems.

## Run locally

Open `docs/index.html` or serve the entire folder with `python3 -m http.server 8000 --directory docs`. The interactive pages use only local scripts and styles. No build, account or package installation is required to play. GitHub Pages serves `docs/`.
