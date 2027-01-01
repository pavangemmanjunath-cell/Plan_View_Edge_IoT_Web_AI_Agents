# Security Policy

EqualView is a simulation, not a production system. Its security still matters: the optional server can hold an AI provider key, and the websites handle the visitor's own AI key in the browser.

## Supported versions

| Version | Supported |
| --- | --- |
| 1.0.x | Yes |
| Earlier, unreleased states | No |

Only the latest release gets security fixes.

## Reporting a vulnerability

**Do not report an exploitable vulnerability in a public issue, pull request or discussion.**

Report it privately through GitHub's private vulnerability reporting: on the repository page, open **Security**, then **Report a vulnerability**. If that button is not there, open a public issue that says only that you have a security report and asks for a private contact. Put no details in it.

## What to include

- the affected version or commit;
- a description of the vulnerability;
- the steps to reproduce it;
- its impact: what an attacker could read, change or spend;
- a suggested fix, if you have one.

Do not include real API keys, passwords or personal data in the report. If a key was exposed, say where, not what it is.

## What is in scope

- The optional server in `server/`: the AI gateway (`ai.py`), its limits (`guard.py`), the staff key, CORS and the API.
- The websites in `web/` and `bus-desk/`: the Content Security Policy, the cross-site bridge (`bridge/`), the embed script (`embed.js`), panel mode and the handling of the visitor's AI key.
- The browser extension in `extension/`.
- Build and address scripts in `tools/`.

The challenge's browser runtime in `web/runtime/` and `bus-desk/runtime/` is a copy of [cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web). Report problems in it to that project. Tell us too, so the copy can be updated.

## Response expectations

This is a project maintained by one person. I will try to acknowledge a report within two weeks and to publish a fix, or explain why no fix is needed, as soon as I reasonably can. No response time is guaranteed. Reporters are credited in the release notes unless they ask not to be.

## Known security design

- The site's AI key exists only on the server, in an environment variable. It is never in the repository or sent to the browser.
- The gateway accepts only the two sites' origins and the models in the agent files, and caps each answer, each visitor and the whole day. A script outside a browser can fake its origin, so the daily cap and a hard spending limit at the provider are the real protection.
- Every agent action that changes something waits for the visitor's confirmation. Safety devices refuse to switch off in code.
- Only read functions are shared with other websites.
