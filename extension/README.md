# EqualView agents: the browser button

One click on the toolbar button (or **Alt+Shift+E**) opens EqualView's AI agents in a small window. It works on any page you are on. The extension asks for no permissions: it cannot read or change the pages you visit. It only opens EqualView's own address.

## Install it (Chrome or Edge, about one minute)

1. Open `chrome://extensions` (in Edge, `edge://extensions`).
2. Turn on **Developer mode**.
3. Choose **Load unpacked**, and pick this `extension` folder.
4. Pin **EqualView agents** to the toolbar, and click it.

The address it opens is in `config.js`. `npm run connect` writes it, so after you put EqualView online, run `npm run connect -- <addresses>` and reload the extension.

In the window, connect an AI model, then ask. For example: "We are 4 people. Find the quietest hour next week." The agents ask you before they book anything.

A simulation. Concept and design © 2026 Pavan Manjunath. Apache 2.0.
