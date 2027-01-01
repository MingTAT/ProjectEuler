# TimeLab — A Scheduling Playground

[**先自己排一关**](https://mingtat.github.io/ProjectEuler/challenge.html?lang=zh&case=15&v=20270101) · [**Play solo in English**](https://mingtat.github.io/ProjectEuler/challenge.html?lang=en&case=15&v=20270101) · [每日挑战](https://mingtat.github.io/ProjectEuler/challenge.html?lang=zh&series=daily&v=20270101) · [2016 / 2026](https://mingtat.github.io/ProjectEuler/?lang=zh&v=20270101#archive)

Six jobs. Two cores. Six ticks. Both cores are busy the whole time, yet two jobs miss their deadlines. Can you fix the plan? If a level is impossible, prove it.

[![Case 15 starts with two late jobs, T5 and T6. Open the simulator.](docs/preview.svg)](https://mingtat.github.io/ProjectEuler/?v=20270101)

## Why is this in ProjectEuler?

2016 年的仓库里，EulerProjects 和调度实验是两个独立目录。TimeLab 用的是后者的原始输入，与 Project Euler 官方题库无关。这里延续的是自己解题的习惯。先找一组能按时完成的安排，或者给出无解的证明。再把 2016 年的程序和今天的算法放在一起，看看各自在哪些题上犯了错。

The [2016 snapshot](https://github.com/MingTAT/ProjectEuler/tree/2fc91402e55ba87a148a6ed53fcc954b37e6b479) contains both [EulerProjects](EulerProjects/) and a separate [Java scheduling experiment](project_code/Scheduling%20Algorithms). TimeLab turns the latter into 24 personal challenges independent of the official Project Euler problem set. [Scheduling.java](project_code/Scheduling%20Algorithms/src/com/rts/scheduling/Scheduling.java) credits Suresh Vadlakonda for development and Dr. Andrei for the algorithm described there. The 2026 simulator is a separate implementation.

[Learn the rules](https://mingtat.github.io/ProjectEuler/challenge.html?v=20270101#learn) · [Build a policy](https://mingtat.github.io/ProjectEuler/?v=20270101#workshop) · [Dispatch a crew](https://mingtat.github.io/ProjectEuler/resources.html?v=20270101)

## Seven ways to play · 2027

同一道题，可以在不同年份重做。第 15 关有两种全部准时的排法，分别等了 14 拍和 10 拍。做完再看回放，找出首次不同的那一拍。把以前的答案和今天的答案放到同一时钟上，还能看到 2016 年程序的重跑和现代算法如何处理同一组任务。

| Series | Challenge |
| --- | --- |
| [The Archive · 原题档案](https://mingtat.github.io/ProjectEuler/challenge.html?series=archive&case=15) | Build an on-time schedule, then minimize total wait. All 24 original inputs have a verified target or a proof. |
| [Daily Challenge · 每日一题](https://mingtat.github.io/ProjectEuler/challenge.html?series=daily) | The date in Hong Kong selects a deterministic problem. Choose a past date to revisit it. Each puzzle passes a flow feasibility test and a separate dynamic-programming check. |
| [Impossible · 证明无解](https://mingtat.github.io/ProjectEuler/challenge.html?series=impossible) | Give an overloaded interval or select a set of jobs whose total work exceeds their available capacity. |
| [Beat the Algorithm · 超越算法](https://mingtat.github.io/ProjectEuler/challenge.html?series=beat&rule=llf&case=15) | Meet every deadline and, if your opponent does too, strictly improve its total wait. Each opponent only lists winnable matchups. |
| [Minimum Resources · 最少资源](https://mingtat.github.io/ProjectEuler/challenge.html?series=minimum&case=8) | Pick the fewest possible cores and construct a valid schedule. Eliminating one guess with an overload proof is only an intermediate step. |
| [Real World · 现实调度](https://mingtat.github.io/ProjectEuler/resources.html?scene=site) | Choose between extra staff, equipment and a change of order. Test an overrun or a rain window. |
| [Create a Challenge · 设计关卡](https://mingtat.github.io/ProjectEuler/challenge.html?series=create) | Verify and share a puzzle with up to four cores, seven jobs, four ticks per job and a 12-tick horizon. Links contain only numeric problem data and language. |

**Personal journal.** The first move or hint starts a visible-tab timer. The journal keeps attempts, first success, best wait, chosen jobs, hints and plain-text notes in Java, Python or pseudocode. It never executes notes. Retrying preserves a prior trace. A failed branch can reopen the exact prefix before the first irreversible decision. Hints escalate to a full solution only on request. The replay distinguishes earlier attempts by their recorded dates. Older score-only records have no timeline to reconstruct.

This journal uses local browser storage. Export JSON before moving devices or clearing storage. Import validates compatible attempts, then adds previously unseen IDs. The files include your notes in plain text. Keep them private. Shared puzzle URLs exclude the journal and answers. No cloud sync or accounts are involved.

**How verification works.** Each job supplies its remaining work to a flow network with unit edges to its remaining eligible ticks. A tick has capacity equal to the core count. The residual cut of a failed flow identifies jobs whose required work exceeds the sum of their per-tick capacities. Binary search over a failed trace locates the first impossible prefix. Another search finds the smallest feasible core count. [The small-puzzle solver](docs/puzzles.js) minimizes total wait by dynamic programming. [The archive solver](tools/optimize.py) chooses one legal set of ticks per job with a binary integer program. All 24 [targets](docs/solutions.js) are precomputed for offline play.

## Start with a challenge

1. [Solve case 15 by hand](https://mingtat.github.io/ProjectEuler/challenge.html?v=20270101&case=15). Choose jobs for each tick. A feasible schedule earns a mark. If you suspect no schedule can work, submit an interval and prove that the required work exceeds the capacity of the cores. All 24 distinct original inputs have a checked answer of one kind or the other. Scores stay in this browser.
2. [Beat the scheduler](https://mingtat.github.io/ProjectEuler/?v=20270101). Drag jobs or move them with the arrows. A striped block shows late work. Select a block for its finish time. Try a different core count, edit jobs or add your own. The results table compares the same workload across every rule.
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

[Compare 2016 with 2026](https://mingtat.github.io/ProjectEuler/?v=20270101#archive) on the same original input, even after editing your own run. The two archived directories contain 20 [Input](project_code/Scheduling%20Algorithms/Input) files and 21 [InputFiles](project_code/Scheduling%20Algorithms/InputFiles) files. Seventeen repeat an earlier workload. Each of the 24 cases links to its source files, Java implementation and replay output.

| Complete by every deadline | Java EDF | Java LLF | Java A | Modern EDF | Modern LLF |
|---|---:|---:|---:|---:|---:|
| 24 distinct workloads | 11 | 14 | 20 | 13 | 22 |

The archived Java code sorts once and assigns jobs in rotation. It stops at a rejected assignment. Algorithm A also tries swaps. The old timeline reconstructs the accepted lanes from the processor order and releases. The new EDF and LLF reconsider ready jobs each tick, allow preemption by default and complete late jobs. In [case 15](project_code/Scheduling%20Algorithms/Input/input15_EDFA.txt), Java LLF rejects work that modern LLF can finish on time. The old assignment rule and the new one answer different questions.

The [2016 log](project_code/Scheduling%20Algorithms/log/log.txt) is empty. [TestScheduling.java](project_code/Scheduling%20Algorithms/src/com/rts/scheduling/TestScheduling.java) disables logging. The [transcript](docs/java-replay.txt) records 123 fresh Java runs, three per input file. The original timing loop also carries accumulated times from one file to the next and divides each total by the run count of a single file. The new benchmark starts a fresh timer per workload and policy. Its milliseconds depend on the machine and runtime.

## Add a rule

[The workshop](https://mingtat.github.io/ProjectEuler/?v=20270101#workshop) runs all 24 workloads with the settings you choose. Adjust Custom without code. To contribute a new deterministic rule, add an entry to [policies.js](docs/policies.js). The shipped SRTF rule uses this interface.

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

For an independent check of the precomputed targets run `python3 tools/optimize.py` with NumPy and SciPy 1.11 or newer. The optional offline browser test uses `puppeteer-core` with `CHROMIUM=/path/to/chromium node tools/check-ui.cjs`. It exercises both languages, the seven challenge paths, journal persistence and the dispatch decisions at desktop and mobile widths.

The replay harness compiles the archived Java in a temporary directory and compares all outputs to [archive.js](docs/archive.js) and the transcript. It never executes the old binaries. Use `python3 tools/replay.py --write` only to regenerate the snapshots after reviewing any differences.

## Dispatch people and equipment

[Construction](https://mingtat.github.io/ProjectEuler/resources.html) · [Warehouse](https://mingtat.github.io/ProjectEuler/resources.html?scene=warehouse) · [Production line](https://mingtat.github.io/ProjectEuler/resources.html?scene=line)

Start with five people and five fictional jobs. Pin the current plan, mark one worker absent, delay the crane by two hours, or raise the cost of missing an inspection. Compare your order, earliest deadline first and all 120 priority orders. Open any assignment to change crew size, required trade, readiness, dependency, equipment, exclusive zone, duration, deadline or late penalty. Export the scenario as JSON and the dispatch as CSV for offline comparison.

Each job keeps its team from departure through completion. Reusing a worker adds transfer time for the group. A required specialist counts toward the crew. The shared machine and each designated zone are exclusive during work. Construction charges per started 24 hours of delay, the other scenes per hour. The search minimizes penalties within a fixed dispatch rule, then favors punctuality, shorter span and less travel. It does not search all possible start times or team assignments.

**Run what-ifs** recomputes all 120 priority orders for each of 49 equipment arrival hours, all four spending choices, one-hour task overruns and dry versus wet plans. Try the construction preset. A delay of three hours still costs 5,000 simulated units, while four hours costs 8,000. A specialist costs 1,200 and saves a net 3,800 against the optimized original crew. The production preset benefits from a second machine at the default price. A simulated 10:00–14:00 closure moves outdoor jobs clear of the rain. Reordering construction saves 2,000 versus keeping the dry-weather priorities in the same rain.

All times, prices and penalties are fictional. The simulator uses whole-hour steps and omits shift changes, legal rest periods, credential validation, site safety controls and permit checks. Use fictional or anonymized scenarios. Keep any company records and operating rules in private systems.

## Run locally

Open `docs/index.html` or serve the entire folder with `python3 -m http.server 8000 --directory docs`. The interactive pages use only local scripts and styles. No build, account or package installation is required to play. GitHub Pages serves `docs/`.
