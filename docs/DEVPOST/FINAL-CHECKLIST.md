# Final submission checklist

Spend 30 to 60 minutes on this before you press **Submit**. Submissions close on **11 January 2027, 16:00 UTC** (9:30 pm IST). Work down the table. Every item has its state on 1 January 2027, and what you still need to do.

**Legend:**
- ✅ Done and checked on this computer.
- 🟡 Ready, but it needs a step that only you can take.
- ⬜ Not started.

| # | Item | State | Evidence, or what to do |
| --- | --- | --- | --- |
| 1 | Public website is working | 🟡 | Both sites run and pass every test locally. Put them online (step A below), then open both addresses in a private window. |
| 2 | Agent network JSON is publicly accessible | 🟡 | `agent-manifest.json`, the network files and `links.json` are served with CORS open (checker M1 to M5, N1 to N12 PASS). Check again at the public addresses. |
| 3 | Browser-based agent runtime is functional | ✅ | The challenge's runtime, unchanged, runs both networks. Checker P1, P3, P4, P5 and P6 PASS. 23 browser tests pass, including a booking through the compact panel window. |
| 4 | Official conformance checker passes | 🟡 | `Result: PASS` on both sites, run locally with `--scripted-only`. Online, run it without that flag and with `CONFORMANCE_OTARI_API_KEY` set, so P2 (a real model) is checked too (step B). |
| 5 | Quantum and classical optimisation results are genuine | ✅ | `planPods()` runs first come first served, simulated annealing and simulated quantum annealing on the same hour of 109 trains of pods. The waiting scores are 217, 196 and 196, and lower is better. A unit test checks both annealers against every possible plan of a small hour. The site says plainly that no quantum computer is used and no quantum speed-up is claimed. |
| 6 | GitHub repository has README, architecture and licensing | ✅ | `README.md`, `docs/architecture.md`, `LICENSE` (Apache 2.0), `NOTICE`, `RELEASE-NOTES.md` and `CITATION.cff`. Push it (step A). |
| 7 | Zenodo software release and DOI, if desired | 🟡 | `CITATION.cff` is ready (Zenodo reads it). See step C. It is optional. |
| 8 | Public YouTube demo under two minutes | 🟡 | `equalview-with-voice.mp4` is 1:58 with narration. **Cut 0:12.5 to 0:23 first** (step D), then upload as **Public**. |
| 9 | Application screenshots are uploaded | 🟡 | 16 images at 3:2 (1800 × 1200, all under 1 MB) are in `images/`, with captions in `ONE-PAGER.md`. Upload them to the gallery in order. |
| 10 | API keys and confidential data removed | ✅ | A scan on 1 January 2027 found no key patterns (OpenAI, Otari, Groq, Google, AWS, GitHub or private keys) and no `.env` file. `server/.env.example` has an empty `AI_KEY`. The only email address is a library author's credit inside the challenge's runtime. `.gitignore` keeps out `server/.env`, `test-results/` and the video. |
| 11 | Intellectual-property ownership and patent disclosure | 🟡 | The copyright line and `NOTICE` are in place, and the "Earlier work" section is gone from the site. **Only you can settle two things:** whether an employer has rights in your work (check your contract), and whether you want any patent filing before the idea goes public, because submitting makes it public. See `docs/rights-check.md`. This is not legal advice. |
| 12 | Otari email and genuine feedback, if used | ⬜ | If you use Otari, give the email address of your Otari account in the form, and write what really happened: how sign-in went, whether the model called the right tools, and one thing to improve. Do not invent it. |
| 13 | Sponsor-employee question | ⬜ | Answer it yourself, truthfully. Employees of Cognizant, Mozilla, MIT NANDA, AWS and their affiliates may win only the Employee Prize. |

## Steps that only you can take

**A. Put it online.**
1. The public GitHub repository is `Plan_View_Edge_IoT_Web_AI_Agents`.
2. Push the code.
3. Host both sites, on Vercel or Render. The steps are in `docs/publish.md`.
4. Connect the addresses:

   ```shell
   npm run connect -- https://<equalview> https://<bus-desk> --own-key
   npm test
   ```

5. Commit and push again.

**B. Run the checker as a judge would.** In your own terminal, never in a chat:

```shell
set CONFORMANCE_OTARI_API_KEY=<your Otari key>
node ..\agentic-web-main\agentic-web-main\conformance\check_site.mjs https://<equalview>/
node ..\agentic-web-main\agentic-web-main\conformance\check_site.mjs https://<bus-desk>/
```

Both must end with `Result: PASS`.

**C. Zenodo DOI (optional).**
1. Sign in at https://zenodo.org with GitHub.
2. Under **GitHub**, turn the switch on for `Plan_View_Edge_IoT_Web_AI_Agents`.
3. On GitHub, publish a release with the tag `v1.0.0`, and paste the text of `RELEASE-NOTES.md` as its description. Zenodo archives it and gives it a DOI, reading the metadata in `CITATION.cff`. Full steps: `docs/release-guide.md`.
4. Add the DOI badge to `README.md` if you like.

**D. Cut the video, then upload it.** From 0:12.5 to 0:23, the first cut names a real place of worship and quotes news figures. Cut it out, in either of these ways:
- **Clipchamp**, which comes with Windows 11:
  1. Add the video and drag it to the timeline.
  2. Split it at 0:12.5 and at 0:23.0, and delete the middle piece.
  3. Export at 1080p.

  Listen at the cut: "It happens at festivals, monuments and stadiums." should lead straight into "There were tickets, and there was a limit…".
- **YouTube Studio**: after uploading, open **Editor**, then **Trim & cut**, remove 0:12.5 to 0:23.0, and save before you make the video public.

The film script, the film scene and the video script are already fixed, so a new render will not bring it back. The video will be about 1:48.

**E. Final look** (10 minutes):
1. Open the public EqualView address in a private window on a phone and on a computer.
2. Connect a real model, ask for a quiet hour, confirm the booking, and ask about the buses. Press Allow when the card asks.
3. Check that the "Try it out" links open, the video plays, and all 16 images show.
4. Read the whole Devpost page once, as a judge would.

## The hackathon's own guidance: how EqualView matches it

| The organisers say | EqualView |
| --- | --- |
| Agents must run in the browser; they may use backend services | Both networks run in the visitor's browser. The optional server pays for the model or runs the day model, and the sites work without it. |
| Any LLM or API may be used | Otari by default, plus OpenRouter, Google AI Studio, Groq, OpenAI, Anthropic or any OpenAI-compatible provider |
| Neuro SAN (optional) | Both networks are Neuro SAN HOCON, built with the challenge's scripts |
| Otari (optional) | The default router, with "Connect with Otari (US/EU)" and the checker's P2 key |
| NANDA Index (optional) | Not used. The agents find each other by network URL and `links.json`, as the specification describes |
| Idea: a site that books or negotiates by talking to other agentic sites | EqualView books passes, and negotiates bus arrivals with the Arrival Bus Desk, a separate agentic site |
| Idea: a reusable JavaScript library that turns any page into an agent entry point | `embed.js` puts EqualView's agents on any site with one line, and the extension puts them in any browser |
| You own your project | The copyright line, `NOTICE` and the Apache 2.0 licence |
