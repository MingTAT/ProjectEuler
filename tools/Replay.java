package com.rts.scheduling;

import java.io.File;
import java.util.Scanner;
import java.util.logging.Level;

/** New harness for the archived classes. Do not change the original scheduling logic. */
public class Replay {
    public static void main(String[] files) throws Exception {
        ProjectLogger.getLogger().SetLogLevel(Level.OFF);
        for (String path : files) {
            try (Scanner in = new Scanner(new File(path))) {
                Scheduling schedule = new Scheduling();
                schedule.setNumberOfProcessors(in.nextInt());
                int n = in.nextInt();
                for (int id = 0; id < n; id++) {
                    schedule.addTask(new Task(id, in.nextInt(), in.nextInt(), in.nextInt()));
                }
                for (Scheduling.SCHEDULING_TYPE policy : Scheduling.SCHEDULING_TYPE.values()) {
                    boolean ok = schedule.run(policy);
                    System.out.println(path + " " + policy + " " + ok);
                    schedule.displayScheduledTasks();
                }
            }
        }
    }
}
