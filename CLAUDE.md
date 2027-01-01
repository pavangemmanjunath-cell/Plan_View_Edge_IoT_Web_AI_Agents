# Working on EqualView

Two static agentic websites (React, three.js) and an optional FastAPI server for the Open Agentic Web Challenge. Deadline: 11 January 2027, 16:00 UTC (9:30 pm IST). `README.md` explains the product.

## Commands
- `start.bat` (Windows) or `npm start` serves EqualView on 127.0.0.1:8080, the bus desk on localhost:8081 and the Python server on 127.0.0.1:8000. Keep the two host names different.
- `npm run build` after any change to a `.hocon` file or an `agent-manifest.json`.
- `npm test` before every commit. For the server: `server/.venv/Scripts/python -m pip install -r server/requirements-dev.txt`, then in `server/`: `.venv/Scripts/python -m pytest`.
- `npm run connect -- <web> <bus> [<server>] [--site-pays | --own-key]` writes the addresses. `npm run connect -- --local` goes back.

## Structure
- `web/src/app.js` is the React page (htm templates, no build step). `web/src/scene.js` is the three.js view. `web/site-actions.js` registers the agents' functions. `web/equalview_control.hocon` holds the agents.
- `server/app/main.py` has the API, `ai.py` the AI gateway, `guard.py` the limits, `settings.py` every environment variable.

## Rules
- Never edit `runtime/`, `*.network.json`, `agent-mcp.json`, `.well-known/`, `bridge/action-bridge.html` or `bridge/agent-manifest.json` by hand. The runtime is a copy, and the rest are built.
- A new agent function goes in three places: `web/site-actions.js`, `actions.agentTools` in `web/agent-manifest.json`, and the `tools` of the agent that uses it in the `.hocon` file. A test checks this.
- Anything that changes the site has `effect: "irreversible"`, so the visitor confirms it. It also needs words in `DIALOGS` and details in `reviewDetails` in `web/site.js`.
- A function that refuses returns `{ ok: false, reason }` and changes nothing. It does not throw.
- Business rules live in `web/src/`, never in agent instructions. Agents state only facts that a function returned.
- `web/src/engine.js` and `server/app/engine.py` must give the same results. A test compares them.
- `web/bridge/bridge-actions.js` shares reads only. Never share a write with every site.

## Content
- No images or names of a specific deity, no real temple as a customer, no news text or news figures on the site. Research sources are kept privately by the author, outside this repository.
- Say that it is a simulation. Do not claim that anything is certified, deployed or endorsed.
- The websites must work when the server is off. `web/src/api.js` falls back to the browser model.
- `web/config.js`, `tools/addresses.json` and `llm_router` in the manifests are written by `npm run connect`.
- If the import map in `web/index.html` changes, update its sha256 in the Content Security Policy above it. A test checks this.
- Never put an API key, a password or personal data in this repository.
