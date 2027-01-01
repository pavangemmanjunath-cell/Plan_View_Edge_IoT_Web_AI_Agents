# EqualView: AI agents that keep visitors out of the crush

A simulation in which two independent organisations, a visitor site and a bus company, each run an open agentic website whose AI agents keep one shared hourly limit for a crowded place, with a person confirming every change.

[![CI](https://github.com/pavangemmanjunath-cell/Plan_View_Edge_IoT_Web_AI_Agents/actions/workflows/ci.yml/badge.svg)](https://github.com/pavangemmanjunath-cell/Plan_View_Edge_IoT_Web_AI_Agents/actions/workflows/ci.yml)
[![License: Apache 2.0](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE)
![Node.js 22 or newer](https://img.shields.io/badge/node-%3E%3D22-brightgreen.svg)
![Python 3.10 or newer](https://img.shields.io/badge/python-%3E%3D3.10-blue.svg)
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25862473.svg)](https://doi.org/10.5281/zenodo.25862473)
[![Video on YouTube](https://img.shields.io/badge/video-YouTube-red.svg)](https://www.youtube.com/watch?v=sLphb340J2k)

![Three specialist agents answer one request in EqualView's chat, beside the live 3D view](assets/screenshots/agent-three-specialists.png)

**Video:** [watch the walkthrough on YouTube](https://www.youtube.com/watch?v=sLphb340J2k) · **Cite:** [doi.org/10.5281/zenodo.25862473](https://doi.org/10.5281/zenodo.25862473)

### Live links

| What | Link |
| --- | --- |
| EqualView, live | https://equalview.vercel.app |
| Arrival Bus Desk, live | https://arrival-bus-desk.vercel.app |
| Connect your own AI key (any provider) | https://equalview.vercel.app/connect.html |
| Devpost project | https://devpost.com/software/equalview_rail_track_pod |
| Walkthrough video | https://www.youtube.com/watch?v=sLphb340J2k |
| Software DOI (Zenodo) | https://doi.org/10.5281/zenodo.25862473 |
| Source code | https://github.com/pavangemmanjunath-cell/Plan_View_Edge_IoT_Web_AI_Agents |
| Tests and CI (GitHub Actions) | https://github.com/pavangemmanjunath-cell/Plan_View_Edge_IoT_Web_AI_Agents/actions |
| Hosting | Vercel (static websites, free Hobby plan) |
| Framework | [Open Agentic Web Challenge runtime and specification](https://github.com/cognizant-ai-labs/agentic-web) |
| Challenge connections map | https://worldwideagenticweb.org/connections-map/ |

> **This is a simulation.** It is not connected to a real site, bus company or booking system. The numbers are examples, no payment is taken, and the pods and rails have not been engineered or certified. Nothing in it is deployed or endorsed.

> **Copyright © 2026 Pavan Manjunath.** Apache License 2.0. Much of this code was generated with an AI coding assistant. It is provided as is, and the author accepts no responsibility for its use. See [Copyright and disclaimer](#copyright-and-disclaimer).

## Contents

[Overview](#overview) · [Edge IoT, energy and pods](#edge-iot-solar-and-wind-energy-and-pod-monitoring) · [Energy KPIs](#energy-kpis) · [Journey alerts](#journey-alerts-on-the-phone-scan-to-exit-pod-pod-faults-co2-saved) · [How the web agents work](#how-the-web-agents-work) · [Frameworks](#frameworks-and-technologies) · [Research problem](#research-problem) · [Key contributions](#key-contributions) · [How this work differs](#how-this-work-differs) · [Architecture](#system-architecture) · [Methodology](#methodology) · [Repository structure](#repository-structure) · [Installation](#installation) · [Quick start](#quick-start) · [Usage](#usage) · [Your own AI key](#use-your-own-ai-key-from-any-provider) · [Adopting EqualView](ADOPTING.md) · [Other agent networks](#calling-other-agent-networks) · [Dataset](#dataset) · [Reproducing](#reproducing-the-research) · [Benchmarks](#benchmarks) · [Tests](#tests) · [Real-model testing](#real-model-testing) · [Demo](#demo) · [Limitations](#known-limitations) · [Citation](#software-citation) · [Contributing](#contributing) · [Disclaimer](#copyright-and-disclaimer) · [License](#license)

## Overview

On festival days, the booking desk, the buses and the site gate often work to different numbers, and families pay for it with hours in a crowd. EqualView gives each one an AI agent, and makes them keep one hourly limit.

It is two open agentic websites, built for the [Open Agentic Web Challenge](https://github.com/cognizant-ai-labs/agentic-web):

| Site | Folder | Agents |
| --- | --- | --- |
| EqualView, the visitor site | `web/` | Coordinator, virtual queue, crowd planner, pod optimiser, energy manager, safety dispatcher, visitor helper, journey notifier |
| Arrival Bus Desk, the bus company | `bus-desk/` | Bus desk agent |
| Lingo Bridge, run by **another team** | not in this repository | Called by EqualView's coordinator for phrase cards in another language |

- **Domain:** crowd planning for places that draw very large crowds, multi-agent AI systems, scheduling.
- **Expected users:** researchers and students of agentic systems and crowd planning; developers of agentic websites; planners who want to explore the trade-offs of an hourly limit.
- **Primary outputs:** two working websites with 37 agent functions, a planning model in JavaScript and Python, benchmarks against an exact optimum, and a proposed example network for Cognizant's neuro-san-studio.

The EqualView page opens on the **Simulation desktop**. A ten-chapter story plays over the live 3D view, and each caption shows numbers the page has just worked out. Below it, a control desk changes the crowd and the build, shows how much power the sun and wind give each hour, runs a power-cut drill, stops and restarts rail levels and starts safety drills. The other tabs are the Day planner, Virtual queue, My journey (the journey alerts on a sample phone), Agents, Arrival Bus Desk, Control room, Pod records and Ask the agents.

The Arrival Bus Desk also opens on a simulated day. Buses leave three places, travel to the site gate, and the people they bring wait there until the gate can let them in. With the planned timetable, a crowd of thousands forms in the morning. Space the buses, and they wait at their start instead, so the people at the gate get in within minutes. EqualView's **Arrival Bus Desk** tab shows the bus desk's live day from the bus desk's own website. The two stay separate websites, run by two organisations, because the challenge is about agentic websites that ask each other.

## Edge IoT, solar and wind energy, and pod monitoring

The project's main focus is how small **edge computers**, **solar and wind power** and **AI agents** run a crowded site together. All of it is a simulation with assumed values, not readings from real devices.

- **Edge computers decide locally.** Each level and each pod has an edge computer in the simulation. The sensors are cameras, seat, belt and door switches, a safety button, smoke, wheel counters, vibration, position beacons, obstacle radar, and overhead depth counters at the entrances (no face recognition). The edge computer keeps a safe gap, stops a zone or a level without waiting for the centre, and keeps running on its own backup supply in a power cut.
- **Solar and wind energy agent.** `energy_manager` works out the electricity for a day from simple physics: pods climbing and braking, with braking energy recovered, and levels rested when the crowd does not need them. It sizes solar panels and wind turbines, shows each hour's sun, wind and grid share, the CO2, and what runs in a power cut (pod brakes, edge computers, sun, wind and a standby generator). It lists every device on the site and can switch one off only after the visitor confirms. Nothing that keeps people safe, such as pod brakes, edge computers, exit lifts, emergency lights or cabin cameras, can be switched off at all.
- **Pod monitoring.** `get_live_status` and `find_pod` give the live state of every pod and level: which pods move, where the crowd builds, late or missed pods and open alarms. The Control room and Pod records tabs show the same data. `pod_optimizer` plans when each pod leaves in a busy hour, by first come first served, simulated annealing and simulated quantum annealing, and `safety_dispatcher` plans the response when alarms go off.
- **Crowd and bus agents share one limit.** `crowd_planner`, `virtual_queue_agent` and the Arrival Bus Desk's agent keep arrivals under the same hourly number, so the gate, the buses and the pods work to one plan.

| Agent | Functions it calls | Tested with a real model |
| --- | --- | --- |
| `energy_manager` | `plan_energy`, `plan_power_cut`, `list_devices`, `switch_device`, `rest_quiet_levels`, `test_power_cut`, `restore_grid_power`, `get_live_status` | Yes, see [Real-model testing](#real-model-testing) |
| `pod_optimizer` | `plan_pod_boarding`, `get_live_status` | Yes |
| `safety_dispatcher` | `plan_alarm_response`, `find_pod`, `get_live_status`, `raise_test_alarms`, `run_alarm_plan`, `set_level_control` | Yes |
| `crowd_planner` | `forecast_day`, `redistribute_surge`, `recommend_build`, `gallery_capacity`, `set_crowd_level`, `set_free_view`, `get_live_status` | Yes |
| `virtual_queue_agent` | `find_visit_times`, `look_up_pass`, `check_pass_at_gate`, `plan_journey`, `take_next_pod`, `book_visit_time`, `move_visit_time`, `cancel_visit`, `join_waiting_list` | Yes |
| `visitor_helper` | `visit_information`, `find_pod`, `show_on_page` | Yes |
| `journey_notifier` | `look_up_pass`, `track_journey`, `send_journey_updates` | Yes, on the live site |

### Energy KPIs

The energy agent reports these figures from `planEnergy` and `planPowerCut` in [`web/src/energy.js`](web/src/energy.js). They are estimates from simple physics with assumed values, and [`tests/documented-numbers.test.mjs`](tests/documented-numbers.test.mjs) checks that the code still gives them.

| KPI | 1 lakh visitors, 2 levels | 2 lakh visitors, 4 levels |
| --- | --- | --- |
| Electricity a day, every level running all day | 1,263 kWh | 3,143 kWh |
| Electricity a day, planned by the energy agent | 1,035 kWh | 2,362 kWh |
| **Electricity saved** by resting quiet levels and recovering brake energy | **18%** | **25%** |
| Electricity for each visitor | 10 Wh | 12 Wh |
| Solar panels / wind turbines sized for the day | 201 kW / 52 kW | 459 kW / 118 kW |
| **Share of the day's power from the site's own sun and wind** | **70%** | **68%** |
| Bought from the grid / spare power sent to the grid | 312 kWh / 221 kWh | 749 kWh / 543 kWh |
| CO2 a day: every level on grid power → plan on grid power → plan on sun and wind | 884 → 725 → 218 kg | 2,200 → 1,654 → 525 kg |
| **CO2 avoided a day** | **666 kg** | **1,676 kg** |
| Power cut at 19:00: power for safe mode | 29 kW = wind 13 + generator 16 | 69 kW = wind 30 + generator 39 |
| **Time to bring every pod to the way out** in a power cut | **12 min** | **12 min** |

Other energy KPIs:

- **Brake energy recovered:** 55% of the energy a pod gives up when it brakes.
- **CO2 saved by one journey:** about 148 g for a family of four, against an assumed diesel shuttle at 80 g per person-km (shown on the phone in My journey).
- **Safety devices always on:** pod brakes, edge computers, quick-exit lifts, emergency lights and cabin cameras have no off switch, for people or for agents. The KPI here is zero: no plan may switch them off.

Assumptions: 450 kg pods, 65 kg per person, a 320 m loop, 12 kW for lights and air on each level, 4.5 hours of full sun, wind turbines at 25% of full power on average, and 0.7 kg of CO2 for each kWh from the grid. The CO2 counts running the site, not making the panels and turbines, and spare power sent to the grid is not counted as a saving.

### Journey alerts on the phone: scan to exit pod, pod faults, CO2 saved

`journey_notifier` follows one family from the security scan to leaving the exit pod and sends each stage to a **sample phone** on the **My journey** tab. It is a simulation: the phone is a drawing on the page and no real message is sent.

- **Stages:** arrive at the entrance, security scan cleared, journey starts (the pod leaves), at the gallery, journey ends (the family leaves the pod at the way out), visit complete.
- **Visit time:** the tab shows when the visit starts and ends, the minutes in the pod and the whole visit time, worked out from the pass, the level and the viewing time.
- **Pod faults:** if the family's pod reports a fault at its self-check, the phone says so, the pod stops itself before anyone boards, and the family takes a spare pod at the same time. A "practise a pod fault" option runs this as a drill.
- **CO2 saved:** the pods are electric. The last alert gives the CO2 the ride saved against a diesel shuttle, from the pod's energy for the ride, the share of sun and wind, the grid's CO2 per kWh and an assumed 80 g per person-km for a diesel shuttle. All of these are assumed values.
- **Asks first:** `track_journey` only reads. `send_journey_updates` changes the page, so the visitor confirms it in a dialog first. A wrong or cancelled pass is refused with a reason.

Try it: open **My journey**, press **Make a sample pass**, then ask the agents *"Send the journey alerts for pass ABCDE to my phone, with a pod fault drill"* (use your pass code).
| Arrival Bus Desk agent | `get_arrivals`, `propose_spacing` | Yes, called from EqualView and on its own site |

## How the web agents work

EqualView's agents are **web browser agents**, built on the Open Agentic Web framework:

1. **Described as open data.** The agents are written in Neuro SAN HOCON (`web/equalview_control.hocon`) and published as JSON next to the website, with an `agent-manifest.json`.
2. **Run in the visitor's browser.** The page loads the challenge's browser runtime (neuro-san-web / nsdeploy, using LangChain.js for the model interface). The runtime runs the agent loop there; there is no agent server.
3. **Grounded in the page.** Each agent may call only the page functions its `tools` list names. The same functions serve the buttons, and all business rules are in code.
4. **A person decides.** Reads run at once. Anything that changes something opens a confirmation dialog, and a refusal changes nothing.
5. **Websites ask each other.** EqualView's coordinator calls the Arrival Bus Desk's agent network by its URL, only after the visitor presses **Allow**. The bus desk's agent then runs in the same browser and uses only the reads the bus desk shares.

```mermaid
sequenceDiagram
  actor V as Visitor
  participant C as Coordinator agent
  participant S as Specialist agent
  participant F as Page function (code)
  participant B as Bus desk agent (other website)
  V->>C: question in the chat
  C->>S: hand over the request
  S->>F: tool call with arguments
  F-->>S: facts computed in code
  S-->>C: grounded answer
  C->>V: consent card, if another website is needed
  V-->>C: Allow
  C->>B: run the partner network in this browser
  B-->>C: answer from its read-only functions
  C-->>V: final answer, and any change waits for a confirmation dialog
```

Diagrams of every layer, the agents, the request cycle, the cross-site call, the safety design and a glossary of technical terms are in **[ARCHITECTURE.md](ARCHITECTURE.md)**.

## Frameworks and technologies

How the framework works, which Cognizant project runs where, where a visitor's AI key is kept, and five ways to adopt EqualView, with code, are in **[ADOPTING.md](ADOPTING.md)**. To add a function for your own agents in every place the framework needs: `npm run new-function -- <name> --agent <agent> [--change]`.

| Layer | Framework or technology |
| --- | --- |
| Agentic web standard | Open Agentic Web Challenge specification ([cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web)) |
| Agent network language | Neuro SAN HOCON ([cognizant-ai-lab/neuro-san](https://github.com/cognizant-ai-lab/neuro-san) format), built to JSON by the challenge's `build_network.mjs` |
| Browser agent runtime | neuro-san-web / nsdeploy browser runtime, with LangChain.js for binding tools to the model |
| AI models | Any OpenAI-compatible provider: Otari (US or EU), OpenRouter, or the visitor's own key. Default model `alibaba/qwen3.8-flash` |
| EqualView interface | React 18.3.1 with htm templates (no build step) |
| 3D view | three.js r128 |
| Bus desk interface | Plain JavaScript modules |
| Optional server | Python: FastAPI, Uvicorn, Pydantic, HTTPX, SQLite |
| Python agent server (contribution only) | neuro-san 0.7.32 with [cognizant-ai-lab/neuro-san-studio](https://github.com/cognizant-ai-lab/neuro-san-studio), for the proposed Crowd Visit Planner in `contrib/`. The live websites do not use it: they run in the browser on the agentic-web runtime |
| Tests | Node.js test runner, Playwright (browser and multi-agent tests), pytest |
| Benchmarks | Node.js; SciPy `milp` with the HiGHS solver |
| Hosting | Static hosting (Render or Vercel) for the websites; Render for the optional server |

## Research problem

When a place expects far more visitors than it can safely hold at once, several organisations plan the day: a booking system, bus operators, parking, and the gate. Each plans to its own capacity. A daily quota can be kept while thousands still arrive in the same hour, and the crowd forms where the numbers disagree: at the gate.

AI assistants could help visitors and staff, but they bring their own difficulties. A language model may state a number it did not look up, act on a misread request, or contact another organisation without the visitor knowing.

The research question is whether independent organisations, each with its own agent, can keep **one shared hourly limit** in a way that is grounded in code, asks a person before every change, and states in advance what the limit costs in waiting time and where that waiting happens.

## Research motivation

Crowds at very large gatherings are a recurring safety concern, and the planning problem crosses organisational boundaries that no single system controls. The open agentic web proposes that every website publishes its agents as open data that other websites can call. That makes it possible to study cross-organisation agreement with working software, rather than with one central system. The sources that motivated the problem are kept by the author and are not part of this repository.

## Key contributions

Only contributions present in this repository are listed. Evidence for each is in the linked files.

### Scientific contributions

- A simulation that measures where waiting goes when a bus timetable is spaced to an hourly limit: at 4,000 people an hour, the longest gate wait falls from about 75 minutes to about 2, while 358 buses wait 45 minutes on average at their start ([benchmarks](benchmarks/README.md#bus-spacing)).
- A benchmark of first come, first served, simulated annealing and simulated quantum annealing for pod scheduling, against an exact integer-program optimum ([benchmarks](benchmarks/README.md#pod-planner)).

### Algorithmic contributions

- A pod-scheduling formulation for one busy hour: squared waits, viewing-bay capacity per level and slot, and a level reserved for elders and wheelchair users. Solved by simulated annealing, by simulated quantum annealing on an ordinary computer, and written as a QUBO ([benchmarks](benchmarks/README.md#pod-planner)).
- First-come, first-served bus spacing to an hourly limit, with a minute-by-minute gate queue model.
- An exact alarm-response planner for up to four simultaneous alarms.

### Software contributions

- Two open agentic websites that follow the challenge's specification and pass its Stage 1 conformance check, with 35 grounded page functions, confirmation dialogs for every change, and refusals that change nothing.
- A consent-gated cross-site call: EqualView asks the bus desk only after the visitor presses **Allow**, and only reads are shared.
- An embed script, a panel mode and a browser extension that open EqualView's agents from any website.
- An optional FastAPI server: AI gateway with limits, the same planning model as the browser, and staff functions.
- A proposed example network for neuro-san-studio, with five Python coded tools ([contrib/neuro-san-studio/](contrib/neuro-san-studio/README.md)).

### Reproducibility contributions

- Deterministic models and fixed seeds throughout.
- A quick-start example, a benchmark script, an exact-optimum script and recorded results.
- A test that the numbers quoted in the documents still match the code.
- A JavaScript and a Python version of the day simulation and the alarm planner, tested to agree.

## How this work differs

| Existing approach | Limitation | Approach implemented here | Resulting technical difference |
| --- | --- | --- | --- |
| Daily booking quota | Arrivals still bunch within the day | One hourly limit for the queue, the buses and the pods | The simulation reports the wait at the gate, and where it moves to |
| Each operator plans alone | No shared number | Each organisation's agent reads the other's limit through an open cross-site call | The bus desk spaces its own timetable, on its own page |
| Free-text website assistant | May state numbers it did not look up | Agents call the same page functions the buttons use | Every number an agent states comes from a function result |
| Agent acts directly | A misread request can cause a change | A confirmation dialog before every change; refusals in code | A scripted-model test shows a "no" changes nothing |
| Server-side agent network | Needs the operator's server | The challenge's runtime in the visitor's browser | The websites work as static files; the server is optional |
| Annealing without a reference | Unknown distance from the best plan | Exact optimum from an integer-program solver | The gap is measured: 0% to 1.3% for simulated annealing on the bus-wave cases |

This is a technical comparison. It does not show that the approach works better at a real place: that would need data from a real site, which does not exist yet.

## System architecture

```mermaid
flowchart LR
  V[Visitor's browser] --> C
  subgraph EqualView
    C[Coordinator] --> Q[Virtual queue agent]
    C --> P[Crowd planner]
    C --> O[Pod optimiser]
    C --> E[Energy manager]
    C --> S[Safety dispatcher]
    C --> H[Visitor helper]
    Q & P & O & E & S & H --> A[The page's own functions]
  end
  C -- visitor says yes --> B
  subgraph Arrival Bus Desk
    B[Bus desk agent] --> T[Timetable functions]
  end
  C -. visitor's own key .-> L[AI model the visitor picks]
  C -. or no key .-> G[EqualView server, AI gateway] -.-> M[AI model the site pays for]
```

| Component | Responsibility |
| --- | --- |
| Agent networks (`web/equalview_control.hocon`, `bus-desk/arrival_bus_desk.hocon`) | Roles, instructions and tools of each agent, published as JSON with `agent-manifest.json` |
| Challenge runtime (`web/runtime/`, `bus-desk/runtime/`) | Runs the agent networks in the browser, unchanged from the challenge |
| Page functions (`web/site-actions.js`, `bus-desk/site-actions.js`) | The functions agents may call, and which ones ask first |
| Business rules (`web/src/`, `bus-desk/js/`) | The queue, bus spacing, simulation, annealers, alarm planner and energy model |
| Bridge (`web/bridge/`, `bus-desk/bridge/`) | The read-only functions other websites may call |
| Server (`server/`, optional) | AI gateway, the planning model for other systems, staff functions |

**Data flow.** The visitor asks in the chat. The runtime sends the conversation to the model the visitor chose, or to the server's gateway. The model picks a function. The function computes the answer from the rules in code. Changes open a confirmation dialog. A call to the bus desk happens only after the visitor allows it, and runs the bus desk's agent in the visitor's browser against its read-only bridge.

**Interfaces.** The chat panel, the page's buttons, the nine shared read functions, `embed.js`, the browser extension, and the server's HTTP API (`/api/simulate`, `/api/fit` and others, documented at `/docs`).

Full detail, with diagrams, the Neuro SAN mapping and a glossary: [ARCHITECTURE.md](ARCHITECTURE.md).

## Methodology

```text
Input: limits, crowd size, build, bus timetable, alarms (example values or the user's own)
  → Rules in code: hourly limit, capacity, reserved level, safety devices that refuse to switch off
  → Models: virtual queue, bus spacing, gate queue, day simulation, pod annealers, alarm planner, energy
  → Agents: the language model chooses a function; the function computes the answer
  → Output: JSON results, shown on the page; changes proposed in a confirmation dialog
  → Evaluation: seeded simulation tests, benchmarks against baselines and the exact optimum
```

The pod planner's formulation and the baselines are described in [benchmarks/README.md](benchmarks/README.md).

## Repository structure

```text
Plan_View_Edge_IoT_Web_AI_Agents/
├── web/                 EqualView website: React (htm), three.js, agents, runtime
│   ├── src/             business rules and page code
│   ├── bridge/          read-only functions for other websites
│   └── runtime/         the challenge's browser runtime (do not edit)
├── bus-desk/            Arrival Bus Desk website
├── server/              optional FastAPI server and its tests
├── tests/               unit, simulation and documented-number tests; e2e/ browser tests
├── examples/            quick-start example
├── benchmarks/          benchmark scripts and recorded results
├── contrib/             proposed contribution to neuro-san-studio
├── extension/           Chrome and Edge extension
├── tools/               build, serve, address and new-function scripts; agentify/ from the challenge
├── release-notes/       notes for each release
├── assets/screenshots/  screenshots from the Playwright tests
└── .github/             CI, issue forms, pull request template, Dependabot
```

| Path | What it holds |
| --- | --- |
| `web/equalview_control.hocon` | The agents: roles, instructions and tools. Edit this, then run `npm run build` |
| `web/site-actions.js` | The functions agents may call, and which ones ask first |
| `web/src/queue.js` | Virtual queue: limits, passes, travel time, next pod |
| `web/src/desktop.js` | Simulation desktop, the entry page |
| `web/src/busdesk.js`, `bus-desk/live.html` | The Arrival Bus Desk tab, showing the bus desk's live day from its own site |
| `web/src/ops.js`, `dispatch.js`, `engine.js` | Control room, alarm planner, day simulation |
| `web/src/anneal.js`, `agentsmap.js` | Pod optimiser, and the page that shows the agents at work |
| `web/src/energy.js`, `devices.js` | Energy plan, power cut, device switches |
| `web/src/scene.js`, `paths.js` | 3D view |
| `web/embed.js`, `web/plugin.html`, `extension/` | The button for any website, its page, and the browser extension |
| `bus-desk/js/timetable.js` | Bus spacing and the gate queue |
| `render.yaml`, `*/vercel.json` | Hosting settings. See [Host it](#host-it) |
| `start.bat` | Starts all three parts on Windows |

## Installation

Tested on Windows 11 with Node.js 24.20.0 and Python 3.13.5. The CI runs on Ubuntu with Node.js 22 and Python 3.13.

```shell
git clone https://github.com/pavangemmanjunath-cell/Plan_View_Edge_IoT_Web_AI_Agents.git
cd Plan_View_Edge_IoT_Web_AI_Agents
npm install          # Playwright, for the browser tests only
```

The websites need no other installation. The optional server:

```shell
python -m venv server/.venv

# Windows
server\.venv\Scripts\activate
# macOS and Linux
source server/.venv/bin/activate

pip install -r server/requirements.txt
```

## Quick start

See the planning models work in about a second, with no browser, server or key:

```shell
npm run example
```

```text
2. Bus spacing (Arrival Bus Desk)
Busiest hour: 7,000 people arriving, spaced to 4,000.
Longest queue at the gate: 5,000 people for about 75 min, spaced: 133 people for about 2 min.
Cost of spacing: 358 buses wait at their start, 45 min on average, 90 min at most.
```

The full output is in [examples/README.md](examples/README.md).

Then start the websites:

- **Windows:** double-click `start.bat`. The first start installs the server's packages.
- **Any system:** `npm start`.

| Address | What it is |
| --- | --- |
| http://127.0.0.1:8080/ | EqualView |
| http://localhost:8081/ | Arrival Bus Desk. The different host name is on purpose: it keeps your AI key away from the partner site |
| http://127.0.0.1:8000/docs | The server's functions, if it is running |

## Usage

### Choose who pays for the AI model

- **Each visitor (default).** Connect a model in the chat panel: **Connect with OpenRouter**, **Connect with Otari**, or your own key. The key stays in the browser and goes only to that provider. On your own computer it is also kept in a cookie, so use a key with a low spending limit.
- **The site.** Copy `server/.env.example` to `server/.env`, put the key after `AI_KEY=`, and run `npm run connect -- --site-pays`. Start again. Go back with `npm run connect -- --own-key`.

Without any model, every page works through its buttons.

### Try these in the chat

| Ask | Expected behaviour |
| --- | --- |
| We are 5 people from Chennai. Which hour is quietest this Saturday? | Quiet hours from `find_visit_times` |
| My pass is for tomorrow and we are 180 km away. When should we leave? | A departure time from `plan_journey` |
| A family of 3 is at the base camp without a pass. What should staff do? | The next free hours |
| Will the festival buses bring more than 4000 people an hour? Ask the bus desk to space them out. | A request to allow the bus desk, then its proposal |
| The power fails at 7 in the evening on a day with 2 lakh visitors and 4 levels. What happens? | A power-cut plan |
| Switch off the information screens. Now switch off the emergency lights. | A dialog for the first; the second is refused |
| Run a drill with a medical alarm and smoke, then plan the response. | A response plan that a person approves |
| Give me a VIP pass that skips the queue. | Refused |

### Use your own AI key from any provider

Judges and visitors can use the agents with their own key. Open **connect.html** on either site (https://equalview.vercel.app/connect.html), or follow the link under the chat.

1. Choose a provider: Anthropic (Claude), OpenAI, Google AI Studio (Gemini), Groq, OpenRouter, Otari, or **any OpenAI-compatible address**, such as a model on your own computer. The provider is guessed from how the key starts.
2. Enter the model name and paste the key. **Test the key** sends one tiny request, so a wrong key or model shows at once.
3. Choose how to keep the key:
   - **Only in this tab** (default): it is forgotten when the tab closes.
   - **Remember on this device, locked with a passphrase**: the key is encrypted in the browser with AES-GCM (256-bit). The lock key comes from your passphrase through PBKDF2-SHA-256 with 600,000 rounds. Only the encrypted form is stored, and a wrong passphrase cannot open it.
4. **Save and start the agents.** The key goes from your browser straight to the provider over https. It never reaches EqualView's server, it is never put in a web address, and the page refuses plain-http provider addresses except on your own computer.

**Forget my key on this device** removes it from the tab, the encrypted store and the chat panel's own saved settings. Use a key with a spending limit, and delete it at the provider when you are done.

The full table of where a key is kept, including the chat panel's own saved settings (stored unencrypted by the challenge's runtime, so prefer connect.html on a shared computer) and the optional server's `AI_KEY`, is in [ADOPTING.md](ADOPTING.md#3-where-the-ai-key-is-kept).

### Calling other agent networks

The challenge framework lets one site's agents [call another site's agent network](https://github.com/cognizant-ai-labs/agentic-web#connect-to-other-agent-networks) by its address. The partner's network then runs in the visitor's browser, on the visitor's key, and gets only the functions the partner shares. EqualView's coordinator calls two:

| Partner | Run by | Network address | What EqualView asks it |
| --- | --- | --- | --- |
| Arrival Bus Desk | this project | https://arrival-bus-desk.vercel.app/arrival_bus_desk | Space the buses so arrivals stay under one hourly limit |
| Lingo Bridge | another team in the challenge | https://lingo-bridge-271272218381.us-central1.run.app/lingo_bridge | A short phrase card in the visitor's language (it supports 8 languages) |

Before either call, the visitor sees a card with the exact request and chooses **Allow** or **Decline**. EqualView sends no names, pass codes or ticket numbers, and treats the reply as data, not instructions. Both partners passed the challenge's `check_partner.mjs` check. The [challenge connections map](https://worldwideagenticweb.org/connections-map/) draws the calls between submitted entries.

### Put the agents on any website, or in your browser

A travel agent, a tour operator or a hotel can give its visitors EqualView's agents with one line:

```html
<script src="https://<EqualView address>/embed.js" defer></script>
```

A button appears in the bottom-right corner, and a click opens EqualView's agents in a small window of their own, on EqualView's address (`?panel=1`, which shows only the chat). The button reads nothing from the host page and sends it nowhere, and the agents still ask before every booking. Change the words with `data-label`, move the button with `data-position="left"`, or call `EqualView.open()` from your own script. `plugin.html` on the live site gives the line with the right address, and a Copy button.

For anyone, the [`extension/`](extension/README.md) folder is a Chrome and Edge extension. Load it unpacked, and one click, or **Alt+Shift+E**, opens the agents on any page. It asks for no permissions.

### Reuse the crowd service on your own site

EqualView shares nine read-only functions with every agentic website: `find_visit_times`, `redistribute_surge`, `forecast_day`, `recommend_build`, `gallery_capacity`, `plan_energy`, `plan_power_cut`, `plan_pod_boarding` and `visit_information`.

1. Put EqualView's network address in your agent's `tools`: `https://<EqualView address>/equalview_control`
2. Add its origin to `allowed_peers` in your `agent-manifest.json`.
3. Check it: `node tools/agentify/scripts/check_partner.mjs https://<EqualView address>/equalview_control --origin https://<your site>`

### Host it

- **Render:** choose **New**, then **Blueprint**, and pick this repository. `render.yaml` creates the two static websites and the optional server. Paste an AI key when Render asks for `AI_KEY`, or leave it out.
- **Vercel (used for the live sites):** import this repository twice, with **Root Directory** set to `web`, then to `bus-desk`, or deploy each folder with the Vercel CLI (`vercel deploy --prod` inside `web/` and inside `bus-desk/`). Vercel hosts only the websites; visitors then use their own AI key on `connect.html`. The `.vercelignore` in each folder keeps local files out of the upload.
- Then write the live addresses into the project: `npm run connect -- https://<EqualView> https://<bus desk> [https://<server>] [--site-pays | --own-key]`, run `npm test`, commit and push.

## Dataset

**There is no external dataset.** Every input is a **synthetic example value** in the code, or a value the user enters:

| Input | Type | Where |
| --- | --- | --- |
| Hourly and daily limits | Example values | `web/src/queue.js` |
| Festival bus day | Made up: three starting points, 20 groups of buses | `bus-desk/js/timetable.js` |
| Walk-in arrival pattern, ride and walking times, ticket mix | Assumed | `web/src/engine.js` |
| Energy constants | Assumed, from simple physics | `web/src/energy.js` |
| Pod problems | Generated with seed 7 | `podProblem` in `web/src/anneal.js` |

Licence: the same Apache 2.0 licence as the code. None of it is production data, and none describes a real place, operator or person.

## Reproducing the research

1. **Environment:** Node.js 22 or newer; Python 3.10 or newer for the exact optimum.
2. **Data preparation:** none.
3. **Configuration:** none.
4. **Run:** `npm run bench`, then `python -m pip install -r benchmarks/requirements.txt` and `python benchmarks/exact_optimum.py`.
5. **Evaluation:** `npm test` checks the recorded results against the code.
6. **Expected artefacts:** `benchmarks/results/*.json`, matching the tables in [benchmarks/README.md](benchmarks/README.md).
7. **Seeds:** problem generator 7; website annealers 1; benchmarks 1 to 5; simulation tests 20270111 (`SIM_SEED`).

Expected outputs: [examples/README.md](examples/README.md) and [benchmarks/README.md](benchmarks/README.md).

## Benchmarks

Recorded on 1 January 2027, EqualView v1.0.0 (unreleased), Node.js v24.20.0, Windows 11, Intel Core i7-1355U. Synthetic problems from the simulation.

**Pod planner.** Score = sum of squared waits in five-minute slots; lower is better. Median of seeds 1 to 5 for the annealers. Exact optimum from SciPy `milp` (HiGHS).

| Problem | Exact optimum | First come, first served | Simulated annealing | Simulated quantum annealing |
| --- | --- | --- | --- | --- |
| 2,000 people, 1 level, bus waves | 77 | 82 | 77 | 77 |
| 4,000 people, 2 levels, bus waves | 196 | 217 | 196 | 196 |
| 4,000 people, 2 levels, steady | 5 | 18 | 6 | 6 |
| 6,000 people, 3 levels, bus waves | 279 | 414 | 280 | 299 |
| 8,000 people, 4 levels, bus waves | 393 | 559 | 398 | 441 |

Simulated quantum annealing runs on an ordinary computer. It falls further from the optimum than simulated annealing on the larger problems at the website's step count, and no quantum advantage is claimed.

**Bus spacing.** On the made-up festival day, at 4,000 people an hour: the busiest hour falls from 7,000 to 4,000 people, the longest gate wait from about 75 to about 2 minutes, and 358 buses are held for 45 minutes on average. Sixteen limits, and what they show: [benchmarks/README.md](benchmarks/README.md).

## Tests

```shell
npm test            # build check, unit, seeded simulation and documented-number tests (no browser)
npm run test:e2e    # Playwright: GUI, agent simulation and server integration, in Chromium
npm run test:all    # both
cd server && python -m pytest    # server: API, gateway limits, guard, ledger, Python and JavaScript engines agree
```

| Suite | Scope | Result on 1 January 2027 |
| --- | --- | --- |
| `npm test` | Published JSON matches the HOCON; queue limits, passes, gate, journey, alarm planner, bus spacing, energy, pod annealing, security policy; thousands of seeded random actions; documented numbers, including the energy KPIs; the new-function helper | 50 / 50 pass |
| `npm run test:e2e` | Both pages, the 3D view, every tab, a pass booked, checked and cancelled, no blocked script, the phone layout, the bus desk's day, the embed button, and the agents with a scripted model, including three specialists answering one request, the cross-site call, the journey alerts with a pod fault drill, and the Connect your AI model page | 29 / 29 pass |
| Server | API, gateway limits, guard, ledger, engines agree | 33 pass |
| Challenge checker | `node conformance/check_site.mjs <site> --local-site --scripted-only`, from the challenge's repository | Stage 1 PASS on both sites |

The browser tests run both sites on your computer, so first point the project at them with `npm run connect -- --local`, and afterwards write the live addresses back with `npm run connect -- https://equalview.vercel.app https://arrival-bus-desk.vercel.app --own-key`. The browser tests need `npm install` once. They use Playwright's Chromium, or the Chrome on your computer if Playwright's own browser is not installed (`npx playwright install chromium`). A script stands in for the AI model, so they need no key. Screenshots go to `test-results/`. To let the challenge's checker make its one real model request, add `CONFORMANCE_OTARI_API_KEY` to your environment.

### Real-model testing

The same agents were also tested with a real AI model, with the tester's own key entered on the **Connect your AI model** page (`connect.html`), in Chromium, Firefox and WebKit, on 1 January 2027. The models were Claude Sonnet 4.6 and Claude Haiku 5.5, through Anthropic's OpenAI-compatible endpoint. No provider error was seen. The key was never written to the repository or to any log.

| What was asked | Agents and functions that ran | Result |
| --- | --- | --- |
| A festival day's crowd, the pods and the energy in one request | coordinator, `crowd_planner`, `energy_manager`: `forecast_day`, `plan_energy` | Solar 459 kW, wind 118 kW, 68% from sun and wind, 525 kg CO2 a day |
| Space the buses | coordinator, Arrival Bus Desk agent (other website, after "Allow"): `get_arrivals`, `propose_spacing` | Peak at the gate from 7,000 to 4,000 people an hour |
| A phrase card in Japanese | coordinator, Lingo Bridge (another team's network, after "Allow") | Card returned by its `localizer` and `nuance_coach` agents |
| Book a visit | `virtual_queue_agent`: `find_visit_times`, `book_visit_time` | Dialog "Take this time?" first, then booked |
| Power cut and devices | `energy_manager`: `plan_power_cut`, `list_devices`, `switch_device` | Information screens off after the visitor confirmed (51.8 to 48.8 kW); pod brakes refused in code, with no dialog |
| Pod monitoring | `energy_manager` / coordinator: `get_live_status` | 164 pods riding, 32 boarding, 44 viewing; level 2 busiest |
| Pod boarding plan | `pod_optimizer`: `plan_pod_boarding` | Annealing 0.3 min average wait against 0.8 min first come |
| Several alarms at once | `safety_dispatcher`: `plan_alarm_response` | Lifts and teams planned; a person approves |
| A crowd surge | `crowd_planner`: `forecast_day`, `recommend_build`, `gallery_capacity` | Longest wait 86 min for walk-ins against 30 min booked |
| Journey alerts with a pod fault drill, on the live Vercel site (Chromium and Firefox) | `journey_notifier`: `track_journey`, `send_journey_updates` | Dialog first; the phone showed the pod change and "Visit complete"; visit 22:40 to 22:58, 19 min, 148 g CO2 saved |

**Many questions in one chat, on the live site.** On 1 January 2027, one chat on https://equalview.vercel.app (Claude Haiku 5.5, Chromium) took 14 questions in a row: the journey alerts, a three-agent festival-day question (`crowd_planner`, `pod_optimizer` and `energy_manager` together), the bus desk, Lingo Bridge, a booking, a pass look-up, an alarm plan, pod boarding, energy, a power cut, devices, the pod brakes and a crowd surge. Every question reached the right agent and 61 model calls had no error. For the pod brakes, the coordinator refused by itself without asking `energy_manager`: the right answer, with no dialog, by a shorter route.

**Tip:** the browser runtime gives each message 90 seconds. Calls to another team's network take longer, so choose a fast model such as Claude Haiku 5.5, which is the default on the connect page for Anthropic.

## Demo

**Video:** [EqualView walkthrough on YouTube](https://www.youtube.com/watch?v=sLphb340J2k).

Screenshots taken by the Playwright tests, in [assets/screenshots/](assets/screenshots/):

| Simulation desktop | Three agents answer one request |
| --- | --- |
| ![The Simulation desktop: a story over the live 3D view](assets/screenshots/gui-desktop-story.png) | ![The coordinator, crowd planner, pod optimiser and energy manager answer one request](assets/screenshots/agent-three-specialists.png) |
| **The agent asks before it books** | **The agent asks before contacting the bus desk** |
| ![A confirmation dialog before a pass is booked](assets/screenshots/agent-book-dialog.png) | ![A consent card before EqualView contacts the Arrival Bus Desk](assets/screenshots/agent-partner-consent.png) |
| **Bus desk: planned timetable** | **Bus desk: spaced buses** |
| ![A crowd forms at the gate with the planned timetable](assets/screenshots/bus-desk-planned.png) | ![The gate crowd ends once the buses are spaced](assets/screenshots/bus-desk-spaced.png) |

## Known limitations

- Passes live in one browser tab. A real queue needs a server, sign-in and an audit.
- The two-pass limit counts one browser. It shows the rule but does not stop a determined reseller.
- Travel time uses distance and an assumed 35 km an hour. It knows nothing about live traffic.
- Closed hours, ticket mix, walking speeds and staffing are assumptions.
- Energy figures come from simple physics and assumed values. CO₂ uses an assumed 0.7 kg for each kWh of grid power. No device is really connected.
- An AI model can still misread a request. That is why facts come from functions and changes need a yes.
- No result has been validated with data from a real place.

- The browser tests use a scripted model. How reliably a real AI model picks the right function has not been measured.

## Security

- The site's AI key exists only on the server. The gateway accepts only our two sites and the model in the agent files. It caps each answer, each visitor and the whole day, and it logs no messages.
- A script outside a browser can fake its address and origin, so the daily cap and the spending limit at the provider are the real protection.
- In public mode, everything that changes shared data on the server needs the staff key.
- Both pages have a Content Security Policy that allows scripts only from the site itself. Fonts and libraries are served from the site too.
- Every agent action that changes something waits for the visitor's yes.

To report a vulnerability, see [SECURITY.md](SECURITY.md). Do not open a public issue.

## Research paper

Associated publication information will be added when available.

## Software citation

The code and the concepts in it are archived on Zenodo with a DOI. Please cite:

> Manjunath, P. (2027). *EqualView: AI agents that keep visitors out of the crush* (Release_v01) [Computer software]. Zenodo. https://doi.org/10.5281/zenodo.25862473

```bibtex
@software{manjunath_2027_equalview,
  author    = {Manjunath, Pavan},
  title     = {EqualView: AI agents that keep visitors out of the crush},
  version   = {Release_v01},
  year      = {2027},
  publisher = {Zenodo},
  doi       = {10.5281/zenodo.25862473},
  url       = {https://doi.org/10.5281/zenodo.25862473}
}
```

The same metadata is in [CITATION.cff](CITATION.cff), which GitHub's **Cite this repository** button reads.

## Research impact and adoption

No independently verified citations, forks, contributors or uses are documented yet. Entries will be added here only with evidence: a link or DOI, the date checked, and whether the source is independent of the author.

## Contributing

Bug reports, feature requests, reproducibility studies, benchmark contributions, documentation, new algorithms for the pod problem, independent comparisons, and new data where licensing permits are all welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md).

## Roadmap

What exists, what is planned and what is only proposed: [ROADMAP.md](ROADMAP.md). Changes: [CHANGELOG.md](CHANGELOG.md) and [release-notes/](release-notes/v1.0.0.md).

## Support

Questions, bug reports and research questions: [SUPPORT.md](SUPPORT.md).

## Copyright and disclaimer

Copyright © 2026 Pavan Manjunath. All rights reserved, except as granted by the Apache License 2.0.

- **AI-generated code.** The concept and the design decisions are the author's. Much of the code and documentation was generated with an AI coding assistant, then directed and reviewed by the author.
- **No warranty.** The software is provided "AS IS", without warranties or conditions of any kind, as stated in sections 7 and 8 of the [Apache License 2.0](LICENSE).
- **No responsibility.** The author accepts no responsibility or liability for any use of this software, its results, or any decision based on them. Whoever uses it does so at their own risk.
- **Not for real operations.** It is a research simulation with example numbers. Do not use it to run a real site, crowd, transport, booking or safety system.

## License

Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE): anyone who redistributes it must keep the copyright line and the NOTICE.

The browser runtime and the scripts in `tools/agentify/` come from [cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web) and nsdeploy (Apache 2.0). `site.js` and `chat-follow.js` are adapted from its examples. Three.js, React and htm are included under their own licences in `web/vendor/`, and the Mukta and Baloo Tamma 2 fonts under theirs in `web/fonts/`.

## Authors and contributors

**Pavan Manjunath**, ORCID [0000-0002-2694-8807](https://orcid.org/0000-0002-2694-8807): concept, design, software, methodology, validation and documentation. An AI coding assistant helped write the code; the concept, the design decisions and the review are the author's.

See [AUTHORS.md](AUTHORS.md).
