# EqualView: the Devpost entry, field by field

Everything to paste into the Devpost form, in the form's order. Replace each `<...>` first, and read each sentence: this is your entry, in your name.

- The images are in [`images/`](images/), all 1800 × 1200 (3:2) and under 1 MB.
- [`EqualView-one-pager.pdf`](EqualView-one-pager.pdf) is the file to upload.
- Work through [`FINAL-CHECKLIST.md`](FINAL-CHECKLIST.md) before you press Submit.

---

## General info

**Project name** (as you chose it)

```
EqualView_Rail_Track_POD
```

**Elevator pitch** (195 characters; Devpost allows 200)

```
The booking desk, the buses and the site gate each get an AI agent on their own website. They agree on one safe hourly number, so families wait at home for their time, not in a crush at the gate.
```

---

## Project details (public page)

### About the project

Paste everything between the two lines.

---

## Inspiration

At a festival, a monument, a stadium or any place that draws a crowd, there can be a limit on paper and a crush on the road. The booking desk knows how many people booked. The bus company knows how many people it is bringing. The gate knows how many it can let in. Three organisations hold three numbers, and often nobody compares them until people are already standing in the crowd.

They will not all move to one central system, but each of them has a website. That is why this fits the open agentic web. Each organisation publishes its own agent on its own site, and the agents work together in the visitor's browser, with the visitor's permission.

## What it does

EqualView is **two open agentic websites** that work together in a simulation.

**EqualView, the visitor site, has seven agents.** A coordinator talks to the visitor and hands each request to the right agent:

- **Virtual queue:** finds the quietest hour, gives a free pass with a pod time, works out when to leave home, and moves a late family to the next pod with the same pass.
- **Crowd planner:** forecasts a whole day and finds the smallest build that works.
- **Pod optimiser:** plans a busy hour at once with simulated annealing and a quantum-inspired version, on an ordinary computer.
- **Energy manager:** uses sun and wind first, rests rail levels the crowd does not need, and runs a safe power-cut plan. For 2 lakh visitors in a day, it cuts the estimated electricity by 25%, and sun and wind cover about 68% of the rest.
- **Safety dispatcher:** plans the response to several alarms at once, and a person approves the plan.
- **Visitor helper:** explains the visit and finds a family's pod.

**The Arrival Bus Desk is a separate website with its own agent.** EqualView's coordinator asks it, by its network address and only after the visitor presses **Allow**, whether its buses will bring more people than the gate can take. The bus desk answers with a timetable that holds buses at their start. Its own page plays the day:

| Timetable | Worst moment at the gate |
| --- | --- |
| As planned | 5,000 people wait about 75 minutes |
| Spaced to 4,000 people an hour | At most 133 people wait, about 2 minutes. 358 buses wait at their start instead |

**The Simulation desktop is the front page.** A ten-chapter story plays over the live 3D model, and every number in it is worked out by the same functions the agents call. Below it, a control desk changes the crowd and the build, shows the sun, wind and grid power at that hour, runs a power-cut drill, and stops or restarts rail levels. EqualView's **Arrival Bus Desk** tab shows the bus desk's live day from the bus desk's own website.

**Any website can offer the agents.** A travel agent, a tour operator or a hotel adds one line, `<script src=".../embed.js">`, and gets an "ask the agents" button. One click opens EqualView's agents in a small window of their own. For anyone else, a browser extension does the same from the toolbar. The button reads nothing from the host page, and the agents still ask before every booking.

**It is fair by design.** Passes are free and hold no name or ID number. A paid ticket buys a longer look and never a shorter queue. In our simulation of 1 lakh visitors, booked times cut the average wait from about 3 hours to about 10 minutes.

## How I built it

- **Open agentic web:** both sites are written in HOCON. The challenge's own scripts publish them as `agent-manifest.json` and a data-only network file, and the challenge's browser runtime runs them. There is no agent server.
- **Grounded functions:** the agents call 31 functions on the page, the same ones the buttons use, so there is one set of rules. Limits live in code, never in prompts, so an agent cannot promise a place that does not exist.
- **Ask first:** every action that changes something is marked irreversible. The page then shows a dialog with the details, and the visitor confirms.
- **Neuro SAN shape:** each site has a front man agent, specialist agents and a toolbox, and EqualView calls the bus desk as an external agent network by URL. I also ported the crowd tools to Python as a Neuro SAN network with AAOSA and sly data, as a proposed contribution to neuro-san-studio.
- **Front end:** React (with htm, no build step), three.js for the 3D model, and canvas for the bus desk's day.
- **AI model:** the visitor connects Otari (US or EU) or their own key. The key goes only to the model router.
- **Optional server:** a FastAPI server can pay for visitors' AI calls, and it runs the same day model as the browser. A test checks that the two agree. The sites work when the server is off.
- **Testing:** 32 unit and seeded simulation tests, 33 server tests, and 23 Playwright tests in a real browser. In the Playwright tests a script stands in for the AI model, so they check what a model must never decide: dialogs, refusals, and asking before contacting a partner. The challenge's conformance checker passes Stage 1 on both sites.

I used an AI coding assistant for much of the code. The concept, the design decisions and the review are mine.

## Challenges I ran into

- **Two sites, one browser.** The partner call runs through a hidden frame from the bus desk's own address. It must answer the runtime within 10 seconds. A browser tries `localhost` on IPv6 first, and a 3D view drawn without a GPU can slow the frame down. Serving on both addresses fixed the first, and the tests now cover the second.
- **Agents must not make things up.** Each agent may state only facts that a function returned, and a function that refuses says why and changes nothing.
- **A story that stays true.** The front-page story reads its numbers from live functions. When you change the crowd, the story changes too.

## Accomplishments that I'm proud of

Two separate websites agree on one safe number, with the visitor's permission and no central system. The queue, bus and staff agents need no rails or new buildings, so they are the part that could be tried first.

## What I learned

<Write two or three sentences of your own. Judges value this part. For example: what surprised you about agents calling page functions instead of answering from memory, or about making two websites trust each other only with the visitor's yes.>

## What's next

- Try the queue rules with people who run a real festival or a crowded monument.
- Connect to a real booking system, through its owner.
- Add agents for parking, water and first aid, each on the website of the organisation that provides it.

## Limits

This is a simulation with example numbers. It is not connected to any real place, bus company or booking system. The pods, rails, solar panels and wind turbines have not been built, engineered or certified.

*Concept and design © 2026 Pavan Manjunath. Code under Apache 2.0.*

---

### Built with (25 tags, the limit)

```
javascript, html5, css3, react, htm, three.js, webgl, canvas, node.js, neuro-san, open-agentic-web, hocon, json, otari, openai-compatible-api, python, fastapi, uvicorn, pydantic, httpx, playwright, simulated-annealing, chrome-extension, github, vercel
```

If you host on Render instead, swap `vercel` for `render`. Leave out `otari` if you do not use it.

### "Try it out" links

1. `<https://your-equalview-address/>`. Put this one first: the judges' checker opens it.
2. `<https://your-bus-desk-address/>`
3. `<https://github.com/<you>/Plan_View_Edge_IoT_Web_AI_Agents>`

### Image gallery (3:2, upload in this order)

Devpost lets you add a caption to each image. Use the captions below.

| File | Caption |
| --- | --- |
| `01-equalview-cover.png` | EqualView: AI agents that keep visitors out of the crush. |
| `02-simulation-desktop-story-over-live-3d.png` | The front page: a story plays over the live 3D model, with numbers worked out by the agents' own functions. |
| `03-simulation-desktop-control-desk.png` | The control desk: crowd and build, sun and wind power at this hour, rail levels and safety drills. |
| `04-day-planner-one-lakh-visitors.png` | Day planner: 1 lakh visitors, each with a time, and the smallest build that serves them. |
| `05-virtual-queue-free-pass-and-leave-time.png` | Virtual queue: a free pass with a pod time, and when to leave home. |
| `06-control-room-sun-and-wind-power-the-pods.png` | Sun and wind power the pods first, and the grid covers the rest. |
| `07-seven-agents-and-one-partner-at-work.png` | Seven agents on EqualView and one on the bus desk, with each call shown as it happens. |
| `08-agent-asks-before-it-books-a-pass.png` | The agent asks before it books: a dialog shows every detail first. |
| `09-agent-asks-before-contacting-the-bus-desk.png` | EqualView asks the visitor before its agent contacts another website. |
| `10-arrival-bus-desk-tab-inside-equalview.png` | The Arrival Bus Desk tab shows the bus company's live day from its own website. |
| `11-bus-desk-planned-timetable-crowd-at-gate.png` | As planned, 7,000 people arrive in one hour, and a crowd waits at the gate. |
| `12-bus-desk-spaced-buses-no-crowd.png` | Spaced to 4,000 an hour: buses wait at their start, and the gate wait drops from 75 to 2 minutes. |
| `13-pod-records-and-3d-view.png` | Every pod ride is recorded, and any pod can be followed in 3D. |
| `14-architecture-two-agentic-websites.png` | Architecture: two agentic websites, one browser runtime, the visitor's own AI model. |
| `15-challenge-checker-stage-1-pass.png` | The challenge's conformance checker: Stage 1 PASS on both sites. |
| `16-architecture-neuro-san-view.png` | The same system in Neuro SAN terms: a front man, six specialist agents, a toolbox and an external agent network. |

Images 08 and 09 were made with a script standing in for the AI model, as in the tests, so no key was needed. The dialogs are the real ones. You can remake every image after a change with `node tools/devpost-images.mjs`.

### Video demo link

```
<https://www.youtube.com/watch?v=...>
```

Your video `equalview-with-voice.mp4` is in this folder. It is 1:58 long, with narration, so it is under the 2-minute limit.

**Cut one part before you upload it.** From **0:12.5 to 0:23**, the narration and captions name a real place of worship, with its deity's name, and quote news figures. That invites the risk you asked to avoid, and the project's own rules forbid it. Cut it with Clipchamp, or with YouTube Studio's **Trim & cut**. The steps are in `FINAL-CHECKLIST.md`, step D. The film reads naturally without it, because "It happens at festivals, monuments and stadiums" leads straight into "There were tickets, and there was a limit…". The film script is already fixed, so a new render will not bring it back.

Then upload the video to YouTube as **Public**, at most 2 minutes, and paste the link above. Do not put the video in the GitHub repository (`.gitignore` keeps it out).

---

## Additional info (for judges and organisers only)

**Upload a file:** `EqualView-one-pager.pdf` from this folder. It is a one-page summary with the architecture.

**URL to your public open agentic website:** `<https://your-equalview-address/>`

**Screenshot of your website:** `images/02-simulation-desktop-story-over-live-3d.png`

**URL to additional tools or services you built:** `<https://your-bus-desk-address/>`

**Description of the additional tools or services:**

```
Arrival Bus Desk: a second, separate open agentic website for a simulated bus company. It publishes its own agent-manifest.json and network file, and its agent can read the day's arrivals, propose a spaced timetable and apply it, asking the visitor first. EqualView's agents call it by its network address, only after the visitor presses Allow. Its page plays the day at the gate minute by minute.

EqualView also shares nine read-only crowd functions that any agentic website can call: find_visit_times, redistribute_surge, forecast_day, recommend_build, gallery_capacity, plan_energy, plan_power_cut, plan_pod_boarding and visit_information.

EqualView button for any website: one line (embed.js) gives a travel agent's or hotel's site an "ask the agents" button that opens EqualView's agents in their own window. plugin.html gives the line with a Copy button. A Chrome and Edge extension does the same from the toolbar, with no permissions.

An optional FastAPI server (Python) can pay for visitors' AI calls, and runs the same day model as the browser. Tests: seeded simulation tests and Playwright tests with a scripted model.
```

**How the project follows the open agentic web specification** (the final reminder asks for this; paste it where the form allows, such as the end of About the project):

```
- Networks as data (§2): both sites are written in HOCON and published as resolved, data-only JSON networks, built with the challenge's scripts.
- Runtime (§3.1): the challenge's own browser runtime, unchanged, runs both networks. Every action that changes something is marked irreversible, so the visitor confirms it in a dialog first.
- Peers by URL (§3.2): EqualView's coordinator calls the Arrival Bus Desk by its network URL. The manifest names it as the only allowed peer, and the visitor approves each contact.
- Public files (§3.3): agent-manifest.json, the network file and links.json are public, with CORS open.
- Pluggable inference (§4): the default router is Otari, and visitors can bring their own key. The key goes only to the model router.
- Security and consent (§5): grounded page functions, refusals that change nothing, no identity data in passes, and a bridge that shares reads only.
- Interop (§6): the challenge's conformance checker passes Stage 1 on both sites.
```

**Are you or any of your team members an employee of Cognizant, Mozilla or AWS?**
Answer this yourself, truthfully. It is a legal statement in your name.

---

## Before you press Submit

- [ ] Both sites are online over https, and `node conformance/check_site.mjs <site>` ends with `Result: PASS` for each. Run it once with `CONFORMANCE_OTARI_API_KEY` set, so P2 (a real model) passes too.
- [ ] The chat works in a private window with a real model: one booking, and one question to the bus desk.
- [ ] The video is public and at most 2 minutes.
- [ ] Every `<...>` above is replaced, and "What I learned" is in your own words.
- [ ] The sponsor-employee question is answered.
- [ ] You have read the Official Rules and the Devpost Terms. Submissions close on **11 January 2027, 16:00 UTC** (9:30 pm IST). Keep the sites online and unchanged while the judges test.
