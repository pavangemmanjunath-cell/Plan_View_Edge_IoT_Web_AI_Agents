# The Devpost pack

Everything for the EqualView entry to the Open Agentic Web Challenge, in one folder.

| File | What it is | Where it goes |
| --- | --- | --- |
| [`ONE-PAGER.md`](ONE-PAGER.md) | Every field of the Devpost form, ready to paste, in the form's order | The Devpost form |
| [`FINAL-CHECKLIST.md`](FINAL-CHECKLIST.md) | The organisers' final checklist with the state of each item, and the steps that only you can take | Work through it before you press Submit |
| [`EqualView-one-pager.pdf`](EqualView-one-pager.pdf) | A one-page summary with the architecture, for judges | **Upload a File** |
| [`images/`](images/) | 16 gallery images at 3:2 (1800 × 1200), numbered in upload order, with captions in `ONE-PAGER.md` | **Image gallery**. Use `02-…` as the **screenshot of your website** |
| `equalview-with-voice.mp4` | The 1:58 demo film with narration. Cut 0:12.5 to 0:23 first (checklist step D) | YouTube, as Public. Not GitHub |
| [`source/`](source/) | The HTML behind the cover, the architecture diagram, the checker picture and the PDF | Edit these, then remake the images |

**Remake every image and the PDF** after a change, with the sites running:

```shell
node tools/devpost-images.mjs
```

## The GitHub repository

The code is at **https://github.com/pavangemmanjunath-cell/Plan_View_Edge_IoT_Web_AI_Agents**. The same address is in `CITATION.cff`, `package.json` and the clone commands.

On GitHub, use this as the repository's **description**:

> Two open agentic websites whose AI agents agree on one safe hourly number for a crowded place. It runs in the browser, asks before every change, and is a simulation.

And these as its **topics**: `open-agentic-web`, `ai-agents`, `multi-agent`, `neuro-san`, `otari`, `crowd-management`, `virtual-queue`, `simulated-annealing`, `threejs`, `react`, `hackathon`.
