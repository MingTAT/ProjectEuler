# TimeLab · Beat the scheduler

[**Play in English →**](https://mingtat.github.io/ProjectEuler/?lang=en) · [**中文版 →**](https://mingtat.github.io/ProjectEuler/?lang=zh) · [Revisit 2016](https://mingtat.github.io/ProjectEuler/#archive)

Six jobs. Two cores. Six ticks. The cores are busy the entire time, but two jobs still finish late. Can you fix the queue without adding a core?

[![Case 15 starts with two late jobs, T5 and T6. Play TimeLab.](docs/preview.svg)](https://mingtat.github.io/ProjectEuler/)

## December 2016 → December 2026

In 2016 I saved a Java scheduling experiment in a repository called ProjectEuler. Ten years later I went back to the input files. One six-line example was enough to make me want to try it by hand.

The name of this repository is historical. The interactive project is about real-time scheduling. The original [Java source and test cases](https://github.com/MingTAT/ProjectEuler/tree/2fc91402e55ba87a148a6ed53fcc954b37e6b479/project_code/Scheduling%20Algorithms) are still here, untouched. The header of [Scheduling.java](project_code/Scheduling%20Algorithms/src/com/rts/scheduling/Scheduling.java) credits Suresh Vadlakonda for development and Dr. Andrei for the algorithm described there. The 2026 simulator is a separate implementation.

## Try three things

1. **Case 15.** Use the arrows or drag the jobs. A striped segment means a job ran past its deadline. Select any block to see when it finished.
2. **Change your mind.** Pause at tick 4 and move another job to the front. Turn off preemption in Rules and try again. Use Intervene to take a core offline or inject a one-tick urgent job due on the next tick. Share includes the workload, order, custom weights and interventions in its URL fragment.
3. **Compare the same input.** Select a strategy in the results table. The archive below it always uses the untouched input, even if you have edited your own run.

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
| Custom | Smallest weighted score, recalculated for each ready job |

Open **Rules** to change the three integer weights (0–9). The default score is `2 × slack + 1 × remaining work − 1 × time spent waiting`. Try `1 / 0 / 0` to reproduce LLF, `1 / 1 / 0` for EDF, or `0 / 0 / 1` to prioritize the longest wait. The challenge compares your queue against all six policies by on-time completions.

Equal priorities favor earlier arrivals, then the smaller job number. The manual queue, EDF, LLF and Custom can preempt on each tick. A lost core interrupts any policy. In round robin, arrivals at a quantum boundary queue before expired slices. Reordering during replay affects priority from that tick. Reordering at the beginning or end replaces the initial order and clears earlier priority changes.

## Reproduce the archive

The archived Java code sorts once and dispatches in rotation. It stops on a rejected assignment. The replay shows only accepted jobs, reconstructing each lane from the recorded order and release times. Algorithm A also tries to swap previously assigned tasks. The browser's modern policies consider ready jobs each tick and finish late jobs. The two approaches have different rules, so their counts are specific to these examples.

| All jobs accepted | Java EDF | Java LLF | Java A |
| --- | ---: | ---: | ---: |
| 20 original cases | 11 | 14 | 20 |

These are fresh runs of the archived source, not historical performance logs. The 2016 [case 15](project_code/Scheduling%20Algorithms/Input/input15_EDFA.txt) and the other 19 files are in the original Input folder.

Open `docs/index.html` directly or run `python3 -m http.server 8000 --directory docs`. No build, external packages, analytics, or account required. GitHub Pages serves only `docs/`.

From the repository root, run the following to verify the engine (Node.js 20+) and replay (Python 3.10+, JDK 17+).

```sh
node --test tests/*.test.js
python3 tools/replay.py
```

The harness compiles Java sources into a temporary folder and compares the 60 new outputs to `docs/archive.js`. It does not execute the old binaries. Use `python3 tools/replay.py --write` to regenerate the snapshot deliberately.
