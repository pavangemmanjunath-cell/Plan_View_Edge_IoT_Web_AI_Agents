# Crowd Visit Planner

The **Crowd Visit Planner** is an agent network for places that draw big crowds on a few days of the year, such as
festivals, museums, monuments and stadiums. It gives visitors a free, fair virtual queue and gives organisers three
planning tools: what a daily limit means on a surge day, a bus timetable that keeps the gate calm, and a plan for one
busy hour of departures made by simulated annealing.

It is adapted from [EqualView](https://github.com/pavangemmanjunath-cell/Plan_View_Edge_IoT_Web_AI_Agents), an entry for the
Open Agentic Web Challenge. Everything runs on a made-up day. It books, moves and controls nothing real.

---

## File

[crowd_visit_planner.hocon](../../../registries/industry/crowd_visit_planner.hocon)

---

## Description

A front man, `visit_planner`, talks to the visitor and hands each request to specialists through AAOSA:

- **queue_desk** finds the quietest hours with room for a group and books a free pass for the hour the visitor chose.
- **crowd_planner** works out surge days against a daily limit, and plans the departures of one busy hour.
- **bus_desk** holds buses at the start of their route so that no hour brings more people than the gate can let in.

Every number comes from a coded tool. The instructions tell the agents never to invent times, waits or counts.

**What it shows:**

- **sly_data for privacy.** `BookVisitTime` writes the pass code to `sly_data["visit_pass"]`. The front man sends it to
  the client with `allow.to_upstream`, so the language model never sees the code and cannot repeat or invent one.
  The bookings of the session also live in `sly_data`, so the coded tools keep no state of their own.
- **Fair rules in code.** A pass is free, nobody can pay to go first, and groups that need step-free access always use
  level 1. The rules live in the coded tools, not only in the prompts.
- **Optimisation as a tool.** `DepartureAnnealer` solves the same busy hour two ways, first come first served and
  simulated annealing, and returns both, so the agent explains a comparison instead of a claim.
- **Refusals, not exceptions.** A tool that cannot help returns `{"ok": false, "reason": ...}` and changes nothing.

---

## Example Conversation

### Human

```text
Our gate lets in 4000 people an hour. Space the festival buses so nobody queues for long.
```

### AI (visit_planner)

```text
On the made-up festival day, the busiest hour brings 7,000 people from 07:30, and the gate queue peaks at
5,000 people at 08:29, a wait of about 75 minutes.

With the proposed timetable, no hour brings more than 4,000 people. 358 buses are held at the start of their
route for 45 minutes on average and 90 at most, where passengers wait in a bus bay. The longest gate queue
becomes 133 people at 17:15, about 2 minutes.

This is a proposal for a person to approve, on a simulated day.
```

### Human

```text
We are 4 people. Which hour is quietest? We'll take 13:00.
```

### AI (visit_planner)

```text
The quietest hours for 4 people are 04:00, 13:00 and 12:00. I booked a free pass for 4 people at 13:00,
entrance 6. Your pass code is on your screen. Please be at the entrance 5 minutes before the hour.
```

---

## Architecture Overview

### Frontman Agent: visit_planner

- The only agent that talks to the visitor. It has no function parameters.
- Sends only `visit_pass` back to the client through `allow.to_upstream.sly_data`.

### Specialist agents

1. **queue_desk**: `FindVisitTimes`, `BookVisitTime`.
2. **crowd_planner**: `SurgeArithmetic`, `DepartureAnnealer`.
3. **bus_desk**: `BusSpacer`.

### Coded tools

All are in [coded_tools/industry/crowd_visit_planner](../../../coded_tools/industry/crowd_visit_planner). They need no
extra packages, call no network and keep no state. Fixed seeds make the same question give the same answer.

---

## Debugging Hints

- If the pass code never reaches the client, check the front man's `allow.to_upstream.sly_data`.
- If an agent quotes a number no tool returned, tighten its instructions. The tools return every fact it needs.

---

## Tests

```bash
python -m pytest tests/coded_tools/industry/crowd_visit_planner
```
