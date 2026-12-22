---
description: Schedule the daily Shiplogue stand-up in Claude Code Desktop
argument-hint: "[time, e.g. 9:00]"
---

# /shiplogue:schedule

Set up a **local** scheduled task in Claude Code Desktop that writes the daily
Shiplogue stand-up using the model running in the scheduled session.

1. If the user did not give a time, ask for a daily local time in 24h `HH:MM`
   (for example `09:00`).
2. Create a local scheduled task named `shiplogue-daily` using Claude Code
   Desktop's Scheduled tasks (formerly Routines).
   - Turn on **Only on this computer**.
   - Choose the current workspace folder.
   - Set the schedule to **Daily** at the requested local time.
   - Set instructions to: "Use the Shiplogue `daily` skill to write today's
     stand-up from local activity. Save the draft. Do not send or post it."
3. If the user needs the task to run with the laptop closed, explain that only a
   Cloud scheduled task can do that; this command creates a local task.
4. Do not change Shiplogue Cloud's scheduled posting time. This is stand-up
   generation, not delivery.
5. Confirm the task name, time, folder, and that it only runs while Claude Code
   Desktop is open and the computer is awake.

A local scheduled task keeps working across restarts. If a run is missed while
the computer is asleep, Claude Code Desktop may run one catch-up run when it
next starts.
