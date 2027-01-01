# Use cases

Each use case is marked:

- **Implemented:** it works in the simulation today, and tests cover it.
- **Conceptual:** the software shows how it could work, but it has not been used for this.
- **Proposed:** a future idea.

All use cases run on example values. None has been used at a real place.

## 1. A family books a quiet visiting time (Implemented)

### Problem
A family wants to visit on a busy day without standing in a crowd.

### User / stakeholder
Visitors.

### Inputs
Group size, day, the family's starting point and distance.

### Workflow
The family asks the agents for a quiet hour. The virtual queue agent calls `find_visit_times` and offers the quietest hours. The family picks one, and the agent calls `book_visit_time`, which opens a confirmation dialog. After "yes", a pass is issued with an entrance and a pod time, and the travel advice says when to leave.

### Outputs
A free pass with a code, an hour, an entrance and a pod time, and a departure time.

### Expected value
The family arrives in an hour with room, rather than at the busiest time.

### Assumptions
The hourly limits are set by the site. Travel uses an assumed 35 km an hour.

### Limitations
Passes live in one browser tab. A real queue needs a server, sign-in and an audit.

## 2. Staff help a family that came without a pass (Implemented)

### Problem
People arrive without a booking for that day, or late for their pod.

### User / stakeholder
Gate staff.

### Inputs
The pass code if there is one, the hour, the group size.

### Workflow
Staff use the gate check. A valid pass is let in. A late pass is moved to the next pod. A family without a pass is offered the next free hours before it leaves the base camp.

### Outputs
Let in or not, the reason, and the offers.

### Expected value
Nobody is turned away without another time.

### Assumptions
The family can wait at the base camp.

### Limitations
There is no identity check, and it does not stop a determined reseller.

## 3. The bus desk spaces its timetable to the site's limit (Implemented)

### Problem
Buses bring more people in some hours than the gate can let in.

### User / stakeholder
The bus company, the site, the passengers.

### Inputs
The site's hourly limit, read by EqualView's agent and passed to the bus desk after the visitor allows it.

### Workflow
EqualView's coordinator asks the bus desk's agent for a proposal. The bus desk shows the spaced timetable on its own page. Its own staff apply it there, after a confirmation.

### Outputs
The busiest hour before and after, the buses held and for how long, and the gate queue before and after.

### Expected value
In the simulation, at 4,000 an hour, the gate's longest wait falls from about 75 minutes to about 2, and 358 buses wait 45 minutes on average at their start.

### Assumptions
Buses keep to the timetable once they leave. Passengers can wait at the starting point.

### Limitations
A made-up day. The cross-site call shares reads only, so the change is always made by the bus desk itself.

## 4. Planners choose a build and a daily limit (Implemented)

### Problem
How many rail levels, entrances and staff does a day of a given size need?

### User / stakeholder
Site planners.

### Inputs
Visitors in the day, levels, entrances, seats per pod.

### Workflow
The control desk or the crowd planner agent runs the day simulation and suggests a build.

### Outputs
Waits, hourly flow, the hour the last visitor finishes, a staffing plan.

### Expected value
A quick way to compare builds before detailed engineering.

### Assumptions
Walking and ride times, ticket mix and pauses are assumed.

### Limitations
The pods and rails have not been engineered. The results show trade-offs, not a design.

## 5. Plan one busy hour of pods (Implemented)

### Problem
Bus waves bring many groups at once, and the viewing levels must not be overloaded.

### User / stakeholder
Operations staff.

### Inputs
People in the hour, levels, seats per pod, bus waves or steady arrivals.

### Workflow
The pod optimiser agent calls `plan_pod_boarding`. It compares first come, first served with two annealers and returns the best plan that fits.

### Outputs
Start and level for each train, and the scores, waits and fullest level.

### Expected value
In the sample hour, 35 trains wait 10 minutes or more instead of 40, with every level within capacity.

### Assumptions
Arrivals in the hour are known.

### Limitations
See [benchmarks](../benchmarks/README.md) for the gap to the exact optimum.

## 6. Safety drills and power cuts (Implemented)

### Problem
Several alarms, or a power cut, at a busy hour.

### User / stakeholder
Safety staff.

### Inputs
Alarm types and positions, or the hour of a power cut.

### Workflow
The safety dispatcher agent proposes lifts and response teams from an exact search. A person approves it. Safety devices refuse to switch off.

### Outputs
A response plan, and a power-cut plan that covers safe mode.

### Expected value
A drill tool that shows the best assignment under the stated cost.

### Assumptions
Team travel times and alarm weights are assumed.

### Limitations
It is a drill in a simulation. It is not a safety system and must not be used as one.

## 7. Another website asks EqualView (Implemented)

### Problem
A travel agent, a hotel or another site wants to give its visitors EqualView's answers.

### User / stakeholder
Other websites and their visitors.

### Inputs
One line of script, or EqualView's network address in the other site's agent.

### Workflow
`embed.js` adds a button that opens EqualView's agents in their own window. Or another agent calls one of the nine shared read functions.

### Outputs
The same answers as on EqualView's own page.

### Expected value
Visitors get quiet times where they already plan their trip.

### Assumptions
The other site lists EqualView's origin as a peer.

### Limitations
Only reads are shared. Bookings happen on EqualView's own address.

## 8. Use the models in research or teaching (Conceptual)

### Problem
Students and researchers need a small, tested example of agents that share one limit.

### User / stakeholder
Researchers, teachers, students.

### Inputs
The code, the benchmarks and the tests.

### Workflow
Change a model or add a planner, then rerun `npm test` and `npm run bench`.

### Outputs
Comparable results against the same baselines and the exact optimum.

### Expected value
A shared starting point for comparisons.

### Assumptions
The synthetic problems are useful for comparing methods.

### Limitations
The problems are synthetic and small.

## 9. Calibrate with a real site's own data (Proposed)

A site that agrees to share its own arrivals, gate rates and timetables could replace the example values and measure the simulation's error. No such data is in this repository, and none has been collected.

## 10. Run the pod problem on quantum hardware (Proposed)

`podQubo` already writes the pod problem in the form quantum annealers accept. Running it on real hardware and comparing it with the exact optimum is proposed, not done.
