# What to enter on Devpost

**This file is replaced by [`DEVPOST/ONE-PAGER.md`](DEVPOST/ONE-PAGER.md), which is up to date. Use that one.**

Replace every `<...>` first. Read each sentence and change anything that is not true for you: this is your entry, in your name.

## Project name
EqualView: AI agents that plan a crowd together

## Elevator pitch
The booking desk, the buses and the site each get an AI agent. They keep one hourly limit, so families wait at home for their time and not in a crowd at the gate.

## Project details

### Inspiration
At a festival, a monument, a stadium or a place of worship, there can be a limit on paper and a crush on the road. The booking desk knows how many people booked. The bus company knows how many people it is bringing. The gate knows how many it can let in. These are three numbers held by three organisations, and often nobody compares them until people are already standing in the crowd.

They will not all move to one central system. But each of them has a website. That is why this fits the open agentic web: each organisation publishes its own agent on its own site, and the agents work together in the visitor's browser.

### What it does
EqualView is two open agentic websites that work together in a simulation.

**The visitor site has seven agents.**
- The virtual queue agent finds the quietest hour, gives a pass with a pod time and an entrance, works out when to leave home from the distance, and moves a late family to the next pod with the same pass. When somebody arrives without a pass, it gives staff a new time to offer, so nobody is just sent away.
- The crowd planner forecasts a whole day and finds the smallest layout that works.
- The pod optimiser plans one busy hour as a whole: which pods start when, and on which level. It uses simulated annealing and a quantum-inspired version, on an ordinary computer. In the sample hour both reach the best plan that exists, which a separate exact solver confirmed. No quantum computer is used, and we claim no quantum speed-up.
- The energy manager reads the electricity in use, rests rail levels that the crowd does not need, recovers braking energy, and uses sun and wind first. In the sample day with 200,000 visitors it cuts the estimated electricity by 25%, and sun and wind cover about 68% of the rest. If the grid fails, it explains and runs the plan: brakes hold, edge computers act without the internet, and every family rides out on standby power.
- The safety dispatcher plans lifts and response teams for several alarms at once. A person approves the plan.
- The visitor helper explains the visit and finds a family's pod.
- The coordinator talks to the visitor, in the visitor's own language if the chosen model supports it.

**The bus company site has its own agent.** The visitor site's agent asks it whether its buses will bring more people than the hour can take. It answers with a timetable that holds buses at their starting points, so people wait in a seat and not in a crowd. In the sample day the busiest hour drops from 7,000 people to 4,000, and 358 of 653 buses wait 45 minutes on average.

**It is fair by design.** Passes are free and hold no name or identity number. Cancelled places go to a waiting list. A paid ticket buys a longer look and never a shorter queue. Ask for a pass that skips the queue, and it is told to refuse.

### How it uses the open agentic web specification
- Each site publishes `agent-manifest.json` and a data-only network file that anyone can read.
- The agents run in the browser with the challenge's runtime. There is no agent server. Visitors bring their own model, or chat without a key through a small FastAPI gateway that the site pays for.
- Agents get facts only from the page's own functions, 31 of them, so they cannot make up a free place.
- Every action that changes something opens a dialog with the details before it runs.
- The visitor site calls the bus site by its network address, and the visitor sees and approves the request first.
- Other sites can call EqualView too. It shares nine read-only functions with any agentic website.

### How I built it
Plain HTML, CSS and JavaScript modules, React for the page and Three.js for the 3D view. The browser runtime and build scripts come from the challenge repository. Buttons and agents call the same functions, so there is one set of rules. The alarm planner compares every possible plan, up to 20,736. I used an AI coding assistant for much of the code. The concept, the design decisions and the review are mine.

### Challenges I ran into
- Agents and 3D compete for the same browser. The agents now load first, and the 3D view stops drawing when it is off screen.
- An agent must not promise a place that does not exist. So limits live in code, and the agents only read them.
- Late families need room on a full day. The queue keeps 2% of every hour for them.

### Accomplishments that I'm proud of
Two separate websites agree on one number, with the visitor's permission and no central system. The queue, bus and staff agents need no rails or new building, so they are the part that could be tried first.

### What I learned
<Write two or three sentences of your own. Judges value this part.>

### What's next
Test the queue rules with people who run a real festival or a crowded monument, connect to a real booking system through its owner, and add agents for parking, water and first aid, each on the site of the organisation that provides it.

### New or existing
Created during the submission period. Work started on 30 December 2026.

### A tool for the community
Any agentic website can call EqualView's crowd functions: free visit times, what a daily limit means for a surge, a day forecast, the smallest layout that works, hourly capacity and visitor information. The README shows how in three steps.

### How it meets the judging criteria
- **Technological implementation.** Two sites on two origins publish `agent-manifest.json` and data-only network files, built with the challenge's own scripts and runtime. Agents run in the browser on the visitor's own model and key. They call 31 grounded page functions, ask before every change, and ask before contacting the other site. The challenge's checker passes on the published files and the page.
- **Design.** One product, not a demo: a virtual queue, a 3D simulation, a control room, pod records, a page that shows every agent at work, and a chat in the visitor's own language if the model supports it.
- **Potential impact.** The problem is specific: the booking desk, the buses and the gate use different numbers. In our simulation of 100,000 people, booked times cut the average wait from about three hours to about ten minutes. For the community, we share nine read-only crowd functions that any agentic website can call.
- **Quality of the idea.** The agents do not sit in one company. They belong to separate organisations that keep their own websites and agree on one safe number, with the visitor's consent. That only works on an open agentic web.

### Limits
This is a simulation with example numbers. It is not connected to any real site, bus company or booking system, and the ride design has not been engineered or certified.

## Built with
javascript, html5, css3, react, three.js, neuro-san, open-agentic-web, otari, python, fastapi

Leave out `otari` if you do not use it.

## Try it out links
1. `<EqualView address>` (put this one first: the judges' checker opens it)
2. `<Bus desk address>`
3. `<GitHub repository address>`

## Video
`<YouTube link, public, under 2 minutes, with your own voice>`

## Images (3:2)
Upload them in this order: `cover.png`, `1-framework.png`, `2-virtual-queue.png`, `3-bus-desk.png`, `4-pods.png`, `5-control-room.png`.

## Otari questions, if you use Otari
- Email: the one on your Otari account.
- Feedback: write what really happened when you used it. For example, how sign-in went, whether the model called the right tool, and one thing to improve.
