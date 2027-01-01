# EqualView architecture

This document maps EqualView to the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/rules) submission requirements and to the [Minimum Viable Specification for a Worldwide Agentic Web](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) ("the spec"). Section numbers such as §3.3 refer to the spec.

**This is a simulation.** It is not connected to a real site, bus company or booking system. No pod, rail, solar panel or wind turbine has been built, engineered or certified.

## 1. What it is

EqualView is two open agentic websites run by two separate organisations in one story:

| Site | Folder | Network | Front agent | Agents | Functions the agents call |
| --- | --- | --- | --- | --- | --- |
| EqualView, the visitor site | `web/` | `equalview_control` | `site_coordinator` | 7 | 31 page functions |
| Arrival Bus Desk, the bus company | `bus-desk/` | `arrival_bus_desk` | `bus_desk_agent` | 1 | 4 page functions (2 shared with other sites) |

Both networks run in the visitor's browser on the challenge's runtime. A small, optional Python server pays for the AI model when the site chooses to, and runs the same planning model for other systems. The websites work without it.

## 2. How each submission requirement is met

| The rules ask for | Where it is | How it is checked |
| --- | --- | --- |
| A publicly accessible conforming `.json` file that describes an agent network and its capabilities | `web/agent-manifest.json` and `web/equalview_control.network.json`. The same pair in `bus-desk/`. Both are built from the `.hocon` sources by `npm run build`. | The challenge's checker: S1, M1 to M5, L1, N1 to N12, F1 all PASS on both sites |
| A `runtime` file that can run the agent network in the browser | `web/runtime/` and `bus-desk/runtime/`: the challenge's reference runtime, unchanged | Checker P1 PASS: the page ran the published network |
| An interface that allows users or agents to interact with the agent network | The "Ask the agents" chat panel on both pages, plus the page's own buttons, which call the same functions. EqualView opens on the Simulation desktop (`web/src/desktop.js`): a story over the live 3D view, and a control desk for the crowd, the build, sun and wind power, rail levels and safety drills | Checker P1, P3, P4. Playwright tests in `tests/e2e/` |
| An optional interface to configure LLMs and keys | "AI model settings" in the chat panel: Connect with Otari (US or EU), Connect with OpenRouter, or any key, model and provider URL | Checker P6 PASS: the key goes only to the model router |
| The network interacts with the website, with other agentic websites, and can be called by them | Agents call the page's functions (`web/site-actions.js`). EqualView calls the bus desk by its network URL. Any site can call nine read-only EqualView functions through `web/bridge/` | Checker P3, P4, P5 PASS. `tests/e2e/agents.e2e.mjs` runs the cross-site call |
| (Beyond the rules) Reach people where they already are | `web/embed.js` adds an "ask the agents" button to any website with one line, and `extension/` adds one to the browser. Both open EqualView's agents in panel mode (`?panel=1`) on EqualView's own address, so nothing of the host page is shared | `tests/e2e/plugin.e2e.mjs`: a stand-in travel site, the panel, and a booking through it |

## 3. System view

```mermaid
flowchart LR
  subgraph Browser["Visitor's browser"]
    UI[EqualView page: React and three.js]
    RT[Challenge runtime]
    UI <--> RT
    RT --> C[site_coordinator]
    C --> Q[virtual_queue_agent]
    C --> P[crowd_planner]
    C --> O[pod_optimizer]
    C --> E[energy_manager]
    C --> S[safety_dispatcher]
    C --> H[visitor_helper]
    Q & P & O & E & S & H --> F[31 page functions<br/>web/site-actions.js]
    F --> M[Business rules<br/>web/src/]
    C -- "after the visitor allows it" --> B[bus_desk_agent<br/>loaded from the bus desk,<br/>run in this browser]
    B --> BR[Bus desk bridge frame<br/>read-only functions]
  end
  RT -- "visitor's key, or none" --> R{LLM router}
  R --> OT[Otari / OpenRouter / any OpenAI-compatible provider]
  R --> GW[EqualView server<br/>AI gateway, optional]
  GW --> OT
  M -. "same results, tested" .- PY[EqualView server<br/>planning model, optional]
```

## 4. The three tenets of the spec

### 4.1 Common multi-agent representation (§2)

- The agents are written in Neuro SAN HOCON: `web/equalview_control.hocon` and `bus-desk/arrival_bus_desk.hocon`.
- `npm run build` runs the challenge's `build_network.mjs` and publishes fully resolved JSON (`*.network.json`), with no includes, environment substitutions or local paths (§2, checker N4).
- Each agent has a unique name, a description, instructions and the list of agents and tools it may call (§2.1, checker N5 to N8). Every function has a JSON Schema for its input.
- No private context passes between networks: the default deny rule applies (§2.1, §5, checker N11).
- The agents call site actions, not coded tools, so no peer code ever runs (§5, checker N12).

### 4.2 Browser execution and site composition (§3)

- **Runtime.** The pages load the reference runtime from their own origin. It parses the network, runs the agent loop with streaming and tool calls, and returns results to the parent agent (§3.1).
- **Site actions.** `web/site-actions.js` registers the functions. Each has a name, a description, a JSON Schema and an effect: `read` or `irreversible` (§3.1).
- **Asking first.** Every `irreversible` function opens the page's own dialog with plain words and the exact details (`DIALOGS` and `reviewDetails` in `web/site.js`). Nothing runs until the visitor says yes. If the site's own rules would refuse, no dialog opens, nothing changes, and the agent gets the reason (§3.1, §5 "user-owned writes", checker P4).
- **Peer composition.** The coordinator lists the bus desk by its network URL, `<bus desk address>/arrival_bus_desk`. On the call, the runtime asks the visitor first, names the bus desk's origin, reads its public `agent-manifest.json` and network, and runs the bus desk agent in this browser with the visitor's own model (§3.2, §5 "consent before contact", checker P5).
- **Reads cross sites, changes do not.** The bus desk's `bridge/bridge-actions.js` shares only its two reads. A change to the bus timetable is made on the bus desk's own page, in its own window, with its own confirmation.
- **Public files.** Both sites publish `agent-manifest.json`, the network file and `links.json` with CORS open to any site, and keep the rest of their code on their own origin (§3.3, checker M2, N2, L1).

### 4.3 Pluggable inference (§4)

| Mode | How | Key handling |
| --- | --- | --- |
| Visitor's own model (default) | `llm_router.byok_router` is Otari. The visitor uses **Connect with Otari** (OAuth, a key with a spending limit is made for this site), **Connect with OpenRouter**, or pastes any key, model and provider URL | The key stays in the browser and goes only to the chosen router (checker P6) |
| The site pays | `npm run connect -- <addresses> --site-pays` points `llm_router.base_url` at the server's gateway, `/ai/v1` | The site's key exists only on the server. The gateway accepts only our two origins and the agents' model, and caps each answer, each visitor and the whole day (`server/app/ai.py`, `guard.py`) |

The network files name a default model, `alibaba/qwen3.8-flash` on Otari, as a hint. The visitor's choice wins (§2.1 "model settings").

## 5. Agents and what grounds them

| Agent | What it does | Functions it may call |
| --- | --- | --- |
| `site_coordinator` | Talks to the visitor, in their language if the model supports it, and passes each request to the right agent or to the bus desk | 3 reads, 6 agents, the bus desk network |
| `virtual_queue_agent` | Quietest hour, free pass, when to leave home, next pod for a late family, gate checks | 9 (5 change something and ask first) |
| `crowd_planner` | Forecasts a day, finds the smallest build that works, spreads a surge | 7 (2 ask first) |
| `pod_optimizer` | Plans one busy hour of pod departures by simulated annealing and a quantum-inspired annealer, on an ordinary computer | 2 reads |
| `energy_manager` | Rests quiet levels, recovers braking energy, uses sun and wind first, runs power-cut drills | 8 (4 ask first) |
| `safety_dispatcher` | Plans lifts and response teams for several alarms at once. A person approves | 6 (3 ask first) |
| `visitor_helper` | Explains the visit and finds a pod | 3 reads |
| `bus_desk_agent` (bus desk) | Reads arrivals and proposes a spaced timetable | 4 (2 ask first, on its own page only) |

Business rules live in `web/src/` and `bus-desk/js/`, never in agent instructions. Agents state only facts that a function returned, so they cannot invent a free place.

## 6. Energy: sun and wind power the pods

The pods ride on electric rail levels. The energy design, in `web/src/energy.js`, follows the crowd:

```mermaid
flowchart LR
  A[Crowd forecast<br/>visitors per hour] --> B[Levels needed<br/>each hour]
  B --> C[Rail electricity<br/>quiet levels rested,<br/>lowest level filled first,<br/>braking energy recovered]
  C --> D{Supply each hour}
  SUN[Solar panels<br/>half-sine output 06:00 to 18:00] --> D
  WIND[Wind turbines<br/>average output, day and night] --> D
  D -->|"sun first, then wind"| PODS[Pods and stations]
  D -->|"only what is left"| GRID[Grid]
  D -->|"spare at noon"| EXPORT[Back to the grid]
  CUT[Power cut] --> SAFE[Safe mode: brakes hold, edge computers act offline,<br/>every pod rides out on sun, wind and standby power]
```

In the sample day of 200,000 visitors on 4 rail levels:

| Figure | Value |
| --- | --- |
| Electricity if every level runs all day | 3,143 kWh |
| Electricity with the plan (quiet levels rested, braking energy recovered) | 2,362 kWh, 25% less |
| From the sun | 1,292 kWh |
| From the wind | 321 kWh |
| From the grid | 749 kWh |
| Share covered by sun and wind | about 68% |

These figures are estimates from simple physics and assumed values, not measurements. The energy manager agent reads them through `plan_energy` and `plan_power_cut`. The Control room shows them as charts, and the 3D view shows the solar field and the wind turbines. In a power cut (`plan_power_cut`, `test_power_cut`), safety devices can never be switched off, and every pod is brought out in under 30 minutes on sun, wind and standby power. A test checks this for every hour from 05:00 to 21:00, at four crowd sizes.

## 7. Two sequences

### A family books a pass

```mermaid
sequenceDiagram
  actor V as Visitor
  participant C as site_coordinator
  participant Q as virtual_queue_agent
  participant P as Page functions
  V->>C: We are 4 people. Book the quietest hour.
  C->>Q: request
  Q->>P: find_visit_times (read)
  P-->>Q: quietest times
  Q->>P: book_visit_time (irreversible)
  P->>V: Dialog: "Take this time?" with date, hour, people
  V-->>P: Take this time
  P-->>Q: pass code, pod time, entrance
  Q-->>C: Booked pass ABCDE
  C-->>V: Booked pass ABCDE. The pass shows on the page.
```

### EqualView asks the bus desk

```mermaid
sequenceDiagram
  actor V as Visitor
  participant C as site_coordinator (EqualView)
  participant RT as Runtime
  participant B as bus_desk_agent (loaded from the bus desk)
  participant BR as Bus desk bridge (its origin)
  V->>C: Will the buses bring more than 4000 an hour?
  C->>RT: call <bus desk>/arrival_bus_desk
  RT->>V: Contact Arrival Bus Desk on your behalf? (origin, request)
  V-->>RT: Allow
  RT->>B: run in this browser, on the visitor's model
  B->>BR: get_arrivals, propose_spacing (reads only)
  BR-->>B: timetable facts
  B-->>C: Busiest hour after spacing: 4,000 people
  C-->>V: answer
```

If the visitor declines, the bus desk is never contacted. A test checks both.

## 8. The optional server

`server/` is a FastAPI app. It does three jobs:

1. **AI gateway** (`ai.py`): `/ai/v1/chat/completions`, for when the site pays. Off (503) without `AI_KEY`.
2. **Planning model** (`engine.py`, `/api/simulate`, `/api/fit` and more): the same results as `web/src/engine.js`. A test compares them.
3. **Staff functions** (ledger, decisions, edge computers): need a staff key in public mode.

CORS allows only the two site origins (`EQUALVIEW_ORIGINS`). The page reaches the server through `web/src/api.js`, and falls back to the browser model when the server does not answer within 2.5 seconds.

## 9. Security and privacy

- Content Security Policy on both pages: scripts only from the site itself. The import map's hash is pinned, and a test checks it.
- Passes are free and hold no name or identity number. Distances are not stored.
- The visitor's key goes only to the router they chose. The site's key exists only on the server.
- Every change waits for the visitor's yes. Safety devices refuse to switch off in the code, not in the agent's instructions.
- Only reads are shared across sites. Bus timetable changes happen on the bus desk's own page.
- No API key, password or personal data is in the repository (checker F1).

## 10. Hosting

Vercel: one project for `web/` and one for `bus-desk/`, each with its `vercel.json` of headers (steps in [publish.md](publish.md)). Or Render: `render.yaml` hosts three services: two static sites (`web/`, `bus-desk/`) and the server. Static sites get the security headers and CORS on the public agent files. `npm run connect -- <EqualView URL> <bus desk URL> [<server URL>]` writes every address into the manifests, the network, `web/config.js`, the bus desk's framing header and back link, and `extension/config.js`. See [publish.md](publish.md).

## 11. How it is tested

| Layer | Command | What it proves |
| --- | --- | --- |
| Build check | `npm test` (first step) | The published JSON matches the HOCON sources |
| Unit tests | `npm test` (`tests/site.test.mjs`) | Queue limits, passes, gate, journey, alarm planner, bus spacing, energy, pod annealing, security policy, manifest and function lists agree |
| Simulation tests | `npm test` (`tests/simulation.test.mjs`) | Thousands of random queue actions, day builds, bus limits, the bus desk's day at the gate, alarm drills and energy days, with a fixed seed. No hourly limit is ever broken, no bus is lost, every refusal has a reason and changes nothing |
| GUI tests (Playwright) | `npm run test:e2e` (`gui.e2e.mjs`) | Both pages load, the 3D view runs, the entry page is the Simulation desktop and its story and controls work, tabs work, a family books, checks and cancels a pass with the buttons, the chat offers Otari, no security-policy violation, the phone layout fits, the bus desk opens on a simulated day whose gate crowd ends when the buses are spaced, and it spaces and resets |
| Agent simulation (Playwright) | `npm run test:e2e` (`agents.e2e.mjs`) | The published network on the real runtime, with a scripted model: booking waits for yes, a "no" changes nothing, a safety device refuses without a dialog, the bus desk is asked only after Allow and never after Decline, and the bus desk's own agent asks before it changes the timetable |
| Integration (Playwright) | `npm run test:e2e` (`integration.e2e.mjs`) | The page uses the server when it is on and the browser model when it is off. Server and browser give the same day. The server answers only our origins, and its gateway is off without a key |
| Server | `python -m pytest` in `server/` | API, gateway limits, guard, ledger, Python and JavaScript engines agree |
| Challenge conformance | `node conformance/check_site.mjs <site> --local-site` from the challenge repository | Stage 1: both sites PASS |

## 12. Known limits

- Passes live in one browser tab. A real queue needs a server, sign-in and an audit.
- Travel time assumes 35 km an hour and knows nothing of live traffic.
- Energy, crowd and staffing figures are assumptions in a simulation.
- An AI model can misread a request. That is why facts come from functions and every change needs a yes.
- In headless Chrome without a GPU, the software-drawn 3D view can slow the bus desk's bridge frame enough for the runtime to open the bus desk in its own window instead. In Chrome with a GPU, the whole partner call takes about a second.

## 13. Storage, dependencies and design decisions

### Storage

| What | Where it is kept | How long |
| --- | --- | --- |
| Passes and the waiting list | In the page's memory (`web/src/queue.js`) | Until the tab is closed. No name or identity number |
| The visitor's AI key | In the browser. On a local computer, also in a cookie | Until the visitor removes it |
| Bus desk timetable changes | In the bus desk page's memory (`Desk` in `bus-desk/js/timetable.js`) | Until the page is reloaded |
| Server ledger of sales | SQLite, in memory by default (`EQUALVIEW_DB`), each row sealed with the hash of the one before | Until the server stops, unless a file is set |
| The site's AI key and staff key | Server environment variables | Set by the host |

### Dependencies

- **Websites:** none fetched at run time. React, htm and three.js are in `web/vendor/`, the fonts in `web/fonts/`, and the challenge's runtime in `runtime/`.
- **Server:** FastAPI, Uvicorn, Pydantic and HTTPX (`server/requirements.txt`).
- **Tests:** Playwright for the browser tests; pytest and NumPy for the server tests.
- **Benchmarks:** NumPy and SciPy for the exact optimum (`benchmarks/requirements.txt`).

### Design decisions

| Decision | Why |
| --- | --- |
| Agents run in the visitor's browser | The open agentic web specification asks for it, and the websites then work as static files with no agent server |
| Business rules in code, not in prompts | A language model can misread or invent. A function cannot break the hourly limit, whatever the model says |
| A confirmation dialog before every change | A person stays in charge of every booking, timetable change and device switch |
| Two websites on two addresses | The problem is between independent organisations. Two origins keep the visitor's key away from the partner site |
| Only reads are shared across sites | Another site can ask, but only the owner's own page changes its data |
| Cross-site call only after **Allow** | The visitor decides whether their question is shared with another organisation |
| The server is optional | The websites must keep working if it is off or asleep. `web/src/api.js` falls back to the browser model |
| Annealing in the browser, exact solver only in benchmarks | The browser has no solver. The benchmarks measure how far the annealers are from the optimum |
| No build step for the websites | Anyone can read and change the code, and the import map is pinned by its hash in the Content Security Policy |

## 14. Copyright and licence

Copyright © 2026 Pavan Manjunath. The concept, design, text, code and film of EqualView are the original work of Pavan Manjunath, built with AI coding assistance. The code is licensed under the Apache License 2.0 (see [LICENSE](../LICENSE) and [NOTICE](../NOTICE)). Anyone who redistributes it must keep the copyright and NOTICE attribution. The browser runtime and the scripts in `tools/agentify/` come from [cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web) under their own Apache 2.0 licence.
