# Architecture: how EqualView's web agents work

This page explains how EqualView's AI agents run inside web browsers, which frameworks they are built on, how one website's agents work with another website's agents, and how all of it is tested. Technical terms are explained in the [glossary](#10-glossary-of-technical-terms) at the end.

> EqualView is a research simulation with example numbers. It is not connected to any real place, bus company or booking system.

## Contents

1. [The big picture](#1-the-big-picture)
2. [Frameworks and technologies](#2-frameworks-and-technologies)
3. [How a web browser agent is built on the framework](#3-how-a-web-browser-agent-is-built-on-the-framework)
4. [The agents](#4-the-agents)
5. [One request, step by step](#5-one-request-step-by-step)
6. [Two websites, two organisations: the cross-site call](#6-two-websites-two-organisations-the-cross-site-call)
7. [Reaching other websites: bridge, embed script and extension](#7-reaching-other-websites-bridge-embed-script-and-extension)
8. [Safety and privacy by design](#8-safety-and-privacy-by-design)
9. [How it is tested, including many agents together](#9-how-it-is-tested-including-many-agents-together)
10. [Glossary of technical terms](#10-glossary-of-technical-terms)

## 1. The big picture

EqualView is **two separate agentic websites**, as if run by two organisations:

| Website | Folder | Local address | Agents | Functions the agents may call |
| --- | --- | --- | --- | --- |
| EqualView, the visitor site | `web/` | http://127.0.0.1:8080 | 7 | 31 |
| Arrival Bus Desk, the bus company | `bus-desk/` | http://localhost:8081 | 1 | 4 |

An **agentic website** publishes its AI agents as open data, next to its pages. A visitor's browser downloads that description and runs the agents itself. The agents answer in a chat panel and act by calling the page's own functions, which are the same ones the buttons use.

```mermaid
flowchart TB
  subgraph Browser["Visitor's web browser"]
    direction TB
    UI["EqualView page<br/>React + htm, three.js 3D view"]
    CHAT["Chat panel<br/>'Ask the agents'"]
    RT["Agent runtime<br/>neuro-san-web / nsdeploy, with LangChain.js"]
    NET["Agent network<br/>equalview_control.network.json"]
    ACT["Site actions<br/>web/site-actions.js"]
    RULES["Business rules<br/>web/src/*.js"]
    CHAT <--> RT
    NET --> RT
    RT -->|tool calls| ACT
    ACT --> RULES
    UI --> RULES
  end
  RT <-->|"chat completions, streamed"| LLM["AI model<br/>Otari, OpenRouter or any OpenAI-compatible provider"]
  RT <-.->|"optional: the site pays"| GW["EqualView server<br/>FastAPI AI gateway"]
  GW <-.-> LLM
  RT <-->|"after the visitor allows it"| BUS["Arrival Bus Desk website<br/>its own agent network and read-only bridge"]
```

The key idea: **the AI model decides which function to call, but the function decides the answer.** Every number an agent states comes from code in `web/src/` or `bus-desk/js/`, so the model cannot invent a free place or break the hourly limit.

## 2. Frameworks and technologies

| Layer | Framework or technology | Version | What it does here |
| --- | --- | --- | --- |
| Agentic web standard | [Open Agentic Web Challenge specification](https://github.com/cognizant-ai-labs/agentic-web) (Minimum Viable Specification for a Worldwide Agentic Web) | as published for the challenge | The rules for publishing agents as open data, running them in the browser, and letting sites call each other |
| Agent network language | **Neuro SAN HOCON** (Cognizant's neuro-san agent-network format) | neuro-san format | `web/equalview_control.hocon` and `bus-desk/arrival_bus_desk.hocon` describe each agent: name, instructions, and which agents and tools it may call |
| Browser agent runtime | **neuro-san-web / nsdeploy browser runtime** | nsdeploy commit `53a787c`, with the edits listed in `web/runtime/README.md` | Runs the agent network in the browser: the agent loop, tool calls, streaming, consent cards, partner networks |
| Model interface inside the runtime | **LangChain.js** (`@langchain/openai`, `@langchain/core`) | bundled in `runtime/generated/agent-runner.bundle.js` | Binds the tools to the chat model and holds the message types. The multi-agent orchestration is the runtime's own |
| Build and publishing tools | nsdeploy / agentify scripts (`tools/agentify/`) | from the challenge | `build_network.mjs` turns HOCON into JSON; `serve_site.mjs` serves a site locally; `check_partner.mjs` checks a partner link |
| EqualView user interface | **React** with **htm** (JSX-like templates without a build step) | React 18.3.1 | The tabs, forms, dialogs and pages |
| 3D view | **three.js** | r128 | The live 3D model of the pods, rails, buses, solar field and wind turbines |
| Bus desk user interface | Plain JavaScript (ES modules) | — | The bus desk's page and its simulated day |
| AI models | Any **OpenAI-compatible chat-completions** provider: Otari (US or EU), OpenRouter, or the visitor's own key and URL | default `alibaba/qwen3.8-flash` on Otari | Chooses functions and writes the answers |
| Optional server | **FastAPI** on **Uvicorn**, with **Pydantic** and **HTTPX**; **SQLite** for the ledger | FastAPI 0.170.7, Uvicorn 0.58.0, Pydantic 2.14.4 (tested) | AI gateway, the same planning model as the browser, staff functions |
| Tests | **Node.js test runner**, **Playwright**, **pytest** | Node 22+, Playwright 1.66 | Unit, simulation, browser and server tests |
| Benchmarks | Node.js; **SciPy** `milp` (**HiGHS** solver) | SciPy 1.18.1 (tested) | Compares the pod planners with the exact optimum |
| Hosting | Static hosting (Render static sites or Vercel) for the websites; Render web service for the server | `render.yaml`, `vercel.json` | The websites are plain files; the server is optional |

## 3. How a web browser agent is built on the framework

### 3.1 From a HOCON file to a running agent

```mermaid
flowchart LR
  H["1. HOCON agent network<br/>web/equalview_control.hocon"] -->|npm run build| J["2. Published JSON<br/>equalview_control.network.json<br/>agent-manifest.json, agent-mcp.json<br/>.well-known/nsdeploy*.json, links.json"]
  J -->|"the page loads it"| R["3. Runtime in the browser<br/>web/runtime/"]
  A["Site actions<br/>web/site-actions.js<br/>name, description, JSON Schema, effect"] --> R
  R --> C["4. Agents in the chat<br/>coordinator + 6 specialists"]
  C -->|"website_&lt;name&gt; tools"| A
```

1. **Write the agents in HOCON.** Each agent has a name, a description, instructions, and a `tools` list naming the other agents, the partner networks and the page functions it may call. Business rules are not in the instructions.
2. **Build.** `npm run build` runs the challenge's `build_network.mjs`. It resolves the HOCON into a data-only JSON network, with no includes, environment substitutions or local paths. It also writes the public manifest files. `npm test` fails if the published JSON no longer matches the HOCON.
3. **Register the site actions.** `web/site-actions.js` registers each page function with a name, a description, a JSON Schema for its input, and an **effect**: `read`, or `irreversible` when it changes something. `agent-manifest.json` lists them under `actions.agentTools`.
4. **Run in the browser.** The page loads the runtime from its own address. The runtime reads the network, and each action an agent lists becomes a `website_<name>` tool for that agent only. When the model asks for a tool, the runtime runs the page's function and gives the result back to the model.

### 3.2 What each file on the website is for

| File | Public? | Purpose |
| --- | --- | --- |
| `agent-manifest.json` | Yes, CORS open | The site's entry point for agents: network address, allowed peers, model router hints, site actions |
| `equalview_control.network.json` | Yes, CORS open | The full agent network, built from the HOCON |
| `links.json` | Yes, CORS open | Named links to partner networks, such as the bus desk |
| `agent-mcp.json`, `.well-known/nsdeploy*.json` | Yes, CORS open | Discovery files, so other tools can find the agents |
| `runtime/` | Served from the site itself | The browser runtime, unchanged by this project |
| `site-actions.js`, `site.js` | Served from the site itself | The functions agents may call, the confirmation dialogs and their details |
| `bridge/` | Served from the site itself | The read-only functions other websites may call |

## 4. The agents

```mermaid
flowchart TB
  V([Visitor]) --> C[site_coordinator<br/>front agent]
  C --> Q[virtual_queue_agent<br/>9 functions]
  C --> P[crowd_planner<br/>7 functions]
  C --> O[pod_optimizer<br/>2 functions]
  C --> E[energy_manager<br/>8 functions]
  C --> S[safety_dispatcher<br/>6 functions]
  C --> H[visitor_helper<br/>3 functions]
  C --> T[3 page reads<br/>get_live_status, gallery_capacity, show_on_page]
  C -. "partner network, by URL,<br/>after 'Allow'" .-> B[bus_desk_agent<br/>Arrival Bus Desk, 4 functions]
```

| Agent | Website | What it does | Functions (those that ask first) |
| --- | --- | --- | --- |
| `site_coordinator` | EqualView | Talks to the visitor, in their language if the model supports it, and hands each request to the right agent or to the bus desk | 3 reads, 6 agents, the bus desk network |
| `virtual_queue_agent` | EqualView | Quietest hour, free pass, when to leave home, next pod for a late family, gate checks | 9 (5) |
| `crowd_planner` | EqualView | Forecasts a day, finds the smallest build that works, spreads a surge | 7 (2) |
| `pod_optimizer` | EqualView | Plans one busy hour of pod departures by simulated annealing and simulated quantum annealing, on an ordinary computer | 2 (0) |
| `energy_manager` | EqualView | Rests quiet levels, recovers braking energy, uses sun and wind first, runs power-cut drills | 8 (4) |
| `safety_dispatcher` | EqualView | Plans lifts and response teams for several alarms at once. A person approves | 6 (3) |
| `visitor_helper` | EqualView | Explains the visit and finds a pod | 3 (0) |
| `bus_desk_agent` | Arrival Bus Desk | Reads arrivals and proposes a spaced timetable | 4 (2, on its own page only) |

In Neuro SAN terms: `site_coordinator` is the **front man**; the six others are **specialist agents**; the page functions are the **toolbox**; and the Arrival Bus Desk is an **external agent network**, called by its URL. The browser runtime has no `sly_data` and no AAOSA routing. EqualView keeps private data, such as a pass code, on the page instead, and the coordinator routes with plain instructions. The proposed Python version in [contrib/neuro-san-studio/](contrib/neuro-san-studio/README.md) uses `sly_data` and AAOSA.

## 5. One request, step by step

A family books the quietest hour:

```mermaid
sequenceDiagram
  actor V as Visitor
  participant UI as Chat panel
  participant RT as Runtime (browser)
  participant M as AI model
  participant C as site_coordinator
  participant Q as virtual_queue_agent
  participant F as Site actions + rules
  V->>UI: "We are 4 people. Book the quietest hour."
  UI->>RT: message
  RT->>M: coordinator's instructions + tools
  M-->>RT: call virtual_queue_agent
  RT->>M: queue agent's instructions + its 9 tools
  M-->>RT: call website_find_visit_times (people 4)
  RT->>F: find_visit_times (read, runs at once)
  F-->>RT: quietest times
  M-->>RT: call website_book_visit_time (date, hour, people)
  RT->>F: book_visit_time (irreversible)
  F->>V: Dialog "Take this time?" with date, hour, people
  V-->>F: Take this time
  F-->>RT: pass code, pod time, entrance
  RT->>M: tool result
  M-->>RT: "Booked pass ..."
  RT-->>UI: answer, streamed
```

- **Reads run at once.** Look-ups change nothing, so they need no confirmation.
- **Changes wait for a person.** An `irreversible` action opens the page's own dialog with the exact details. The model cannot change which actions are marked irreversible.
- **Refusals are answers.** If the rules refuse, for example because the hour is full or a safety device must stay on, the function returns `{ ok: false, reason }`. No dialog opens, nothing changes, and the agent passes the reason on.

## 6. Two websites, two organisations: the cross-site call

The coordinator lists the bus desk by its network address, `<bus desk address>/arrival_bus_desk`. When it calls that address:

```mermaid
sequenceDiagram
  actor V as Visitor
  participant C as site_coordinator (EqualView)
  participant RT as Runtime (EqualView's page)
  participant B as bus_desk_agent (loaded from the bus desk)
  participant BR as Bus desk bridge (frame on the bus desk's origin)
  V->>C: "Will the buses bring more than 4000 an hour?"
  C->>RT: call the bus desk URL /arrival_bus_desk
  RT->>V: Consent card: contact Arrival Bus Desk on your behalf?
  V-->>RT: Allow
  RT->>B: read its public manifest and network, run it in this browser, on the visitor's model
  B->>BR: get_arrivals, propose_spacing (reads only)
  BR-->>B: timetable facts
  B-->>C: "Busiest hour after spacing: 4,000 people"
  C-->>V: answer
```

- **Consent first.** If the visitor declines, the bus desk is never contacted.
- **Reads cross sites; changes do not.** The bus desk's bridge shares only its two reads. A change to its timetable happens on the bus desk's own page, in its own window, with its own confirmation.
- **The visitor's model, the site's limits.** The partner network runs on the visitor's chosen model and within EqualView's step limit, so the partner cannot decide what the visitor pays for.
- **Separate origins.** The two sites use different host names, even locally, so the visitor's key for one site is never readable by the other.

## 7. Reaching other websites: bridge, embed script and extension

```mermaid
flowchart LR
  OTHER["Another agentic website<br/>(stadium, museum, festival)"] -->|"calls by URL"| BRIDGE["EqualView bridge<br/>9 read-only functions"]
  TRAVEL["Travel agent or hotel website"] -->|"one script line: embed.js"| PANEL["EqualView agents in their own window<br/>?panel=1 on EqualView's address"]
  EXT["Chrome / Edge extension<br/>Alt+Shift+E"] --> PANEL
```

- **Bridge:** `find_visit_times`, `redistribute_surge`, `forecast_day`, `recommend_build`, `gallery_capacity`, `plan_energy`, `plan_power_cut`, `plan_pod_boarding` and `visit_information`. Other sites add EqualView's origin to their `allowed_peers`.
- **Embed script:** `<script src="https://<EqualView address>/embed.js" defer></script>` adds a button. It reads nothing from the host page; the agents open on EqualView's own address, where bookings still ask first.
- **Extension:** in `extension/`. It asks for no browser permissions.

## 8. Safety and privacy by design

| Concern | Design |
| --- | --- |
| The model invents facts | Agents may state only what a function returned. Business rules live in code |
| The model acts on a misread request | Every change opens a confirmation dialog; a "no" changes nothing |
| Safety devices | Switching off emergency lights or other safety devices is refused in code, without a dialog |
| Contacting another organisation | A consent card first; reads only across sites |
| AI keys | The visitor's key stays in the browser and goes only to the chosen provider. The site's key exists only on the server |
| Cost of the site's AI key | The gateway accepts only the two sites' origins and the agents' model, and caps each answer, each visitor and each day |
| Scripts from elsewhere | A Content Security Policy allows scripts only from the site itself; the import map is pinned by its hash |
| Server off or asleep | The page falls back to the same model in the browser within 2.5 seconds |
| Personal data | Passes hold no name or identity number; nothing is stored on a server by default |

## 9. How it is tested, including many agents together

The browser tests use **Playwright**. They open both websites in a real Chromium browser and run the published agent networks on the real runtime. A **scripted model** stands in for the AI model: it intercepts the chat-completion requests, recognises which agent is asking by the tools it offers, and answers with the next tool call or sentence. So the tests need no AI key, always behave the same, and check the parts a model must never decide: dialogs, refusals and asking before a partner is contacted.

| Test (in `tests/e2e/`) | Agents involved | What it proves |
| --- | --- | --- |
| The coordinator works with three specialists in one request | coordinator, crowd planner, pod optimiser, energy manager | One question is split across three agents, each calls only its own function, and the answer combines their grounded results (annealed score 196 against 217 for first come; 2,362 kWh) |
| EqualView asks before it contacts the bus desk | coordinator, bus desk agent (other website) | The consent card appears first; after "Allow", the bus desk agent runs its reads through its own bridge and the answer is grounded |
| When the visitor declines, the bus desk is never asked | coordinator, bus desk agent | No request reaches the other website |
| The queue agent books only after "yes" | coordinator, virtual queue agent | Nothing is booked while the dialog waits; the pass the agent names is the one the page shows |
| A "no" changes nothing | coordinator, crowd planner | The crowd level stays the same |
| A safety device cannot be switched off | coordinator, energy manager | Refused in code, and no dialog opens |
| The bus desk agent changes its timetable only after "yes" | bus desk agent | The bus desk's own page changes only after its own confirmation |
| Panel mode and the embed button | coordinator, virtual queue agent | A stand-in travel site opens the agents, and a booking still asks first |
| GUI tests | — | Both pages, the 3D view, every tab, the phone layout, no blocked script |
| Integration tests | — | The page uses the server when it is on and the browser model when it is off, with the same results |

```shell
npm run test:e2e    # Playwright: 24 tests
npm test            # unit, seeded simulation and documented-number tests: 38 tests
```

Screenshots from the Playwright run are in [assets/screenshots/](assets/screenshots/).

## 10. Glossary of technical terms

| Term | Meaning |
| --- | --- |
| **Agentic website** | A website that publishes its AI agents as open data, so any visitor's browser, or another website, can run and call them |
| **Agent** | An AI model with a role, instructions and a list of tools it may call |
| **Agent network** | A group of agents that call each other, described in one file. Here, written in HOCON and published as JSON |
| **Front agent / front man / coordinator** | The agent the visitor talks to. It hands requests to specialist agents |
| **Specialist agent** | An agent with one job, such as the virtual queue, and its own few tools |
| **Tool call** | The model's request to run a named function with arguments, in the OpenAI function-calling format |
| **Site action** | A page function registered for agents, with a JSON Schema and an effect. It becomes a `website_<name>` tool |
| **Effect: read / irreversible** | A read changes nothing and runs at once. An irreversible action waits for the visitor's confirmation |
| **Grounding** | Making the agent state only facts returned by functions, not from the model's memory |
| **HOCON** | Human-Optimised Config Object Notation, a readable superset of JSON used by Neuro SAN for agent networks |
| **Neuro SAN** | Cognizant's framework for multi-agent networks. Its terms include front man, toolbox, sly data and AAOSA |
| **AAOSA** | Adaptive Agent Oriented Software Architecture: agents decide whether a request is theirs before answering. Used in the Python contribution only |
| **sly data** | In Neuro SAN, private data that code can see but the model cannot. The browser runtime has none |
| **Runtime** | The JavaScript that runs the agent network in the browser: the agent loop, tool calls, streaming, consent and partner networks |
| **LangChain.js** | A JavaScript library the runtime uses to bind tools to the chat model |
| **Agent manifest** | `agent-manifest.json`: a website's public description of its agents, actions, model hints and allowed peers |
| **Partner / peer network** | Another website's agent network, called by its URL |
| **Consent card** | The runtime's question to the visitor before it contacts another website |
| **Bridge** | A page, served from a site's own origin, that runs only the reads the site shares with other websites |
| **Origin** | The scheme, host and port of a website. Browsers keep each origin's data apart |
| **CORS** | Cross-Origin Resource Sharing: HTTP headers that let other sites read the public agent files |
| **CSP** | Content Security Policy: HTTP and HTML rules that say which scripts a page may run |
| **Import map** | An HTML block that tells the browser where `react`, `htm` and `three` are, with no build step |
| **BYOK** | Bring your own key: the visitor connects their own AI provider account |
| **LLM router** | The OpenAI-compatible address the runtime sends chat requests to, such as Otari or OpenRouter |
| **AI gateway** | The optional server's endpoint that forwards chat requests with the site's key, within limits |
| **OpenAI-compatible API** | The common chat-completions request format that many AI providers accept |
| **SSE streaming** | Server-Sent Events: the model's answer arrives piece by piece |
| **Panel mode** | `?panel=1`: the page shows only the chat, while its functions keep working |
| **Scripted model** | The test stand-in for the AI model, which answers with fixed steps |
| **Playwright** | A browser automation library used for the end-to-end tests |
| **FCFS** | First come, first served: the baseline planner |
| **Simulated annealing (SA)** | A search that accepts some worse plans early on, then gradually only better ones, to escape dead ends |
| **Simulated quantum annealing (SQA)** | A classical imitation of quantum annealing (path-integral Monte Carlo), run on an ordinary computer |
| **QUBO** | Quadratic Unconstrained Binary Optimisation: the yes-or-no problem form quantum annealers accept |
| **MILP / HiGHS** | Mixed-integer linear programming, and the open-source solver used to find the exact optimum in the benchmarks |
