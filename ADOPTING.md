# Adopting EqualView: the framework, the AI key, and five ways to reuse it

This guide is for developers who want to use EqualView's agents, or build their own agentic website the same way: a museum, a stadium, a festival, a travel site or a transport company. It explains the framework EqualView is built on, where a visitor's AI key is kept, and how to adopt the work, from one line of HTML to your own agents. Everything in EqualView is a simulation with assumed values.

## Contents

1. [The framework in five minutes](#1-the-framework-in-five-minutes)
2. [Which Cognizant project does what](#2-which-cognizant-project-does-what)
3. [Where the AI key is kept](#3-where-the-ai-key-is-kept)
4. [Five ways to adopt EqualView](#4-five-ways-to-adopt-equalview)
5. [Rules that keep an adopted site safe](#5-rules-that-keep-an-adopted-site-safe)

## 1. The framework in five minutes

EqualView follows the **Open Agentic Web** specification from the challenge repository [cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web). Its idea is simple: **a website publishes its AI agents as open data, next to its pages, and the visitor's browser runs them.** No agent server is needed.

```mermaid
flowchart LR
  subgraph Site["Your website (static files)"]
    H["Agent network<br/>HOCON, Neuro SAN format"] -->|npm run build| J["network.json<br/>agent-manifest.json<br/>.well-known files"]
    A["site-actions.js<br/>page functions, each read or irreversible"]
    R["web/src/<br/>business rules"]
    A --> R
  end
  subgraph Browser["Visitor's browser"]
    RT["Agent runtime<br/>neuro-san-web / nsdeploy + LangChain.js"]
  end
  J -->|downloaded| RT
  A -->|"website_&lt;name&gt; tools"| RT
  RT <-->|"chat completions, with the visitor's key"| M["AI model of the visitor's choice"]
  RT <-->|"by URL, after the visitor allows it"| P["Other agentic websites<br/>(partner networks)"]
```

| Part | What it is | In EqualView |
| --- | --- | --- |
| **Agent network** | A list of agents in HOCON: each has instructions and the tools it may call. One is the front agent | `web/equalview_control.hocon`: a coordinator and seven specialists |
| **Build** | Turns the HOCON into a data-only JSON network and writes the public manifest and discovery files | `npm run build` runs the challenge's `build_network.mjs` |
| **Site actions** | The page's own functions, offered to the agents with a name, a JSON Schema and an **effect**: `read` runs at once, `irreversible` opens a dialog first | `web/site-actions.js`, 33 functions |
| **Runtime** | Runs the agent loop in the browser: calls the model, runs the tools, shows dialogs and consent cards | `web/runtime/`, a copy of the challenge's runtime |
| **Partner networks** | Another website's agents, called by URL. The visitor allows each call first. Only the question is sent, never the chat or the key | The Arrival Bus Desk and Lingo Bridge (another team's site) |
| **Bridge** | A small page through which a partner may call your **read-only** functions | `web/bridge/`, nine shared reads |

The model chooses **which** function to call; the function decides **the answer**. Every number an agent states comes from code in `web/src/`, so the model cannot invent a free place or break a limit.

## 2. Which Cognizant project does what

Three projects have similar names. EqualView uses them as follows:

| Project | Organisation on GitHub | What it is | How EqualView uses it |
| --- | --- | --- | --- |
| **agentic-web** | [cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web) | The Open Agentic Web Challenge: the specification, the browser runtime (neuro-san-web / nsdeploy), the build scripts and the conformance checker | **The live websites run on it.** Both sites pass its Stage 1 checker |
| **neuro-san** | [cognizant-ai-lab/neuro-san](https://github.com/cognizant-ai-lab/neuro-san) | The Python engine for multi-agent networks, and the HOCON format for them | EqualView writes its networks in the neuro-san HOCON format. The live sites do not run the Python engine |
| **neuro-san-studio** | [cognizant-ai-lab/neuro-san-studio](https://github.com/cognizant-ai-lab/neuro-san-studio) | Example networks and coded tools that run on neuro-san | `contrib/neuro-san-studio/` is a **proposed** example network for it, the Crowd Visit Planner, with five Python coded tools. It is not part of the live websites and has not been sent upstream yet |

```mermaid
flowchart TB
  AW["agentic-web<br/>(cognizant-ai-labs)<br/>spec, browser runtime, checker"] --> LIVE["EqualView and the Arrival Bus Desk<br/>live websites on Vercel"]
  NS["neuro-san<br/>(cognizant-ai-lab)<br/>Python engine, HOCON format"] -->|"HOCON format"| LIVE
  NS --> NSS["neuro-san-studio<br/>(cognizant-ai-lab)<br/>example networks, coded tools"]
  LIVE -.->|"same planning rules, in Python"| CV["contrib/neuro-san-studio/<br/>Crowd Visit Planner (proposed)"]
  CV -->|"copied into a fork"| NSS
```

**Checked on 1 January 2027.** The Crowd Visit Planner ran inside neuro-san-studio (neuro-san 0.7.32) with a real model, Claude Haiku 5.5. One four-part question reached all three specialists and ran the `SurgeArithmetic`, `FindVisitTimes` and `BusSpacer` coded tools; its bus numbers match the website's bus desk (busiest hour 7,000 → under 4,000). Details are in [contrib/neuro-san-studio/README.md](contrib/neuro-san-studio/README.md).

## 3. Where the AI key is kept

EqualView has no AI key of its own in the browser. Each visitor brings one, or the site owner runs the optional server. **No key is ever in this repository.**

| Where the visitor enters it | Where it is kept | How long | Who can read it |
| --- | --- | --- | --- |
| **Connect your AI model** page (`connect.html`), "this tab only" (the default) | The tab's `sessionStorage` | Until the tab is closed | Scripts of this site in this tab. It is sent only to the provider the visitor chose |
| `connect.html`, "remember on this device" | `localStorage`, **encrypted** with AES-GCM 256. The encryption key comes from the visitor's passphrase by PBKDF2-SHA-256, 600,000 rounds. The passphrase is never stored | Until the visitor presses **Forget my key** | Nobody without the passphrase. After unlocking, it is used for that tab only |
| The runtime's own settings in the chat panel | A saved profile in `localStorage`, **not encrypted** (this is the challenge runtime's behaviour, which EqualView does not change) | Until the visitor deletes it | Scripts of this site on this device. Use `connect.html` instead on a shared computer |
| The site owner's server (optional, "the site pays") | The `AI_KEY` environment variable on the server | While the server runs | Only the server. Browsers never see it. The server answers only EqualView's own two addresses, with a daily limit |

```mermaid
flowchart LR
  V["Visitor"] -->|"types the key"| C["connect.html<br/>password field"]
  C -->|"tab only"| SS["sessionStorage<br/>(this tab)"]
  C -->|"remember"| ENC["AES-GCM ciphertext<br/>in localStorage"]
  ENC -->|"passphrase"| SS
  SS --> RT["Agent runtime"]
  RT -->|"Authorization: Bearer key"| PR["The chosen AI provider only"]
  RT -->|"question only, no key"| PN["Partner websites"]
```

The connect page has a strict Content Security Policy, no inline script, `X-Frame-Options: DENY`, `Cache-Control: no-store` and `Referrer-Policy: no-referrer`. **Forget my key** removes the vault, the tab setup and every saved runtime profile on that device. The browser tests check that a plain key never reaches `localStorage` or a cookie.

## 4. Five ways to adopt EqualView

From the least work to the most:

### 4.1 One line on any website

A travel agent, hotel or tour operator adds EqualView's agents with one line. A button opens them in a small window on EqualView's own address, and every booking still asks first.

```html
<script src="https://equalview.vercel.app/embed.js" defer></script>
```

`https://equalview.vercel.app/plugin.html` gives this line with a Copy button. The [`extension/`](extension/README.md) folder does the same for any page, as a Chrome and Edge extension.

### 4.2 Call EqualView's agents from your own agentic website

If your site already has agents on the Open Agentic Web, list EqualView as a partner network. Your agent can then ask EqualView's coordinator, after your visitor allows it. EqualView shares nine read-only functions: `find_visit_times`, `redistribute_surge`, `forecast_day`, `recommend_build`, `gallery_capacity`, `plan_energy`, `plan_power_cut`, `plan_pod_boarding` and `visit_information`.

In your HOCON, add the address to the agent's `tools` and give it a label:

```hocon
"link_labels": {
    "https://equalview.vercel.app/equalview_control": "EqualView (crowd limits, visit times and energy)"
},
...
"tools": ["website_your_function", "https://equalview.vercel.app/equalview_control"]
```

In your `agent-manifest.json`, allow its origin:

```json
"allowed_peers": ["https://equalview.vercel.app"]
```

Then check the link, and rebuild:

```shell
node tools/agentify/scripts/check_partner.mjs https://equalview.vercel.app/equalview_control --origin https://<your site>
npm run build
```

### 4.3 Use the planning models as a JavaScript library

The rules are plain ES modules with no dependencies. They run in Node.js 22 or newer and in the browser:

```js
import { createQueue, redistribute } from './web/src/queue.js';
import { planEnergy } from './web/src/energy.js';
import { createJourneys } from './web/src/journey.js';

console.log(redistribute({ booked: 70000, arrived: 110000 }));   // who gets a place that day, and who another day
console.log(planEnergy({ visitors: 100000, levels: 2 }).sunAndWindShare);

const queue = createQueue();
const t = queue.find({ people: 4 }).quietestTimes[0];
const pass = queue.book({ date: t.date, hour: t.hour, people: 4 });
console.log(createJourneys(queue).track(pass.pass));               // scan to exit pod, visit time, CO2 saved
```

`npm run example` runs a longer version: [examples/quick-start.mjs](examples/quick-start.mjs).

### 4.4 Fork it for your own place, and add your own functions

1. Fork the repository, then `npm install` and `npm start`.
2. Change the numbers for your place in `web/src/` (limits, levels, travel times, energy values). Each file says which values are assumed.
3. Add a function for your agents with one command. It writes it in every place the framework needs, and the tests check them:

   ```shell
   npm run new-function -- check_parking --agent visitor_helper            # a read
   npm run new-function -- reserve_parking --agent visitor_helper --change # a change: dialog first
   ```

   | What the command writes | Where |
   | --- | --- |
   | A stub that refuses with `{ ok: false, reason }` until you write it | `web/site-actions.js` |
   | The name in `actions.agentTools` | `web/agent-manifest.json` |
   | `website_<name>` in the agent's `tools` | `web/equalview_control.hocon` |
   | With `--change`: dialog words and dialog details | `DIALOGS` and `reviewDetails` in `web/site.js` |

   It refuses a taken name, an unknown agent, and a change given to the coordinator, and then changes nothing.
4. Write the rules in `web/src/`, fill in the description and input schema, tell the agent when to use the function, then run `npm run build` and `npm test`.
5. Host it: `npm run connect -- https://<your site> https://<partner site> --own-key`, then deploy `web/` as static files (Vercel, Render or any static host).

### 4.5 Run the same ideas on a neuro-san server

For a Python back end, [contrib/neuro-san-studio/](contrib/neuro-san-studio/README.md) has the Crowd Visit Planner: a neuro-san network with AAOSA specialists and five coded tools that do every sum. Copy it into a neuro-san-studio fork and run it with its server or command-line client.

## 5. Rules that keep an adopted site safe

- **Business rules in code, not in instructions.** Agents state only facts a function returned.
- **Every change asks first.** A function that changes the site has `effect: "irreversible"`, so the visitor confirms it in a dialog.
- **A refusal is an answer.** A function that cannot do something returns `{ ok: false, reason }` and changes nothing. It does not throw.
- **Share reads only.** The bridge shares read-only functions with other sites. Never share a write with every site.
- **Ask before calling a partner.** A partner network is contacted only after the visitor allows it, and it receives only the question.
- **Keep keys out of code.** Keys stay in the visitor's browser or in the server's environment, never in a repository.
- **Work without a server.** The sites run when the optional server is off.
