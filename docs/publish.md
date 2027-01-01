# Put EqualView online and submit it

Submitting makes the idea public. That ends most patent options outside a few countries, so be sure first. The rules also ask that you alone own the entry. If you are employed, check your contract and tell your employer before you publish.

You sign in, type keys and press the publish buttons yourself. Never paste a key into a chat, not even to Claude.

## 0. Folders on your PC

```text
C:\Hackathons\
  agentic-web\          git clone https://github.com/cognizant-ai-labs/agentic-web.git
  equalview-agentic\    this project
```

Double-click `start.bat` in the project and check that everything works. You need Git, Node.js 22 or newer, Python 3.10 or newer and Chrome.

## 1. Put the code on GitHub

The public repository is `Plan_View_Edge_IoT_Web_AI_Agents` on GitHub. To push the code the first time, in VS Code's terminal in the project folder:

```shell
git init -b main
git add .
git status
git commit -m "EqualView: two agentic websites that share one hourly limit"
git remote add origin https://github.com/pavangemmanjunath-cell/Plan_View_Edge_IoT_Web_AI_Agents.git
git push -u origin main
```

`git status` must not list `server/.env`. The project's `.gitignore` keeps it out.

## 2. Make a key for the shared AI, so judges need none

1. Sign in at your AI provider. The project is set for Otari with the model `alibaba/qwen3.8-flash`.
2. Make a **new key only for this site**, and set a **hard spending limit** on it.
3. Try it on your PC first. See "Choose who pays for the AI model" in `README.md`. Ask each question from the README and check that the agents call the right functions. If the model is weak at this, choose another one in `AI_MODELS` and in both `.hocon` files, then run `npm run build`.
4. Before you go on, run `npm run connect -- --own-key`.

## 3. Host all three parts on Render

1. Sign in at https://render.com with GitHub.
2. Choose **New**, then **Blueprint**, then your `Plan_View_Edge_IoT_Web_AI_Agents` repository. Render reads `render.yaml` and shows two static sites and one server.
3. Paste the key when Render asks for `AI_KEY`. Press **Apply**.
4. Note the three `https://….onrender.com` addresses. Render adds letters when a name is taken.

## 3b. Or host the two websites on Vercel

Vercel hosts static websites for free, with https. Each site has a `vercel.json` with its headers.

1. Sign in at https://vercel.com with GitHub.
2. Choose **Add New**, then **Project**, and import your `Plan_View_Edge_IoT_Web_AI_Agents` repository. Set **Root Directory** to `web`, **Framework Preset** to **Other**, and leave the build command and output directory empty. Press **Deploy**.
3. Do it again with the same repository, with **Root Directory** set to `bus-desk`. The two sites need two projects, so they have two different addresses.
4. Note both production addresses, such as `https://equalview.vercel.app` and `https://arrival-bus-desk.vercel.app`. Use these, not the long preview addresses. If **Settings**, then **Deployment Protection** asks visitors to sign in, turn it off for production, or judges cannot open the sites.
5. Vercel does not run the Python server as it is. Either leave it out, so each visitor connects their own AI model:

   ```shell
   npm run connect -- https://<equalview>.vercel.app https://<bus-desk>.vercel.app --own-key
   ```

   or host only the server on Render (step 3) and give its address too, with `--site-pays`.
6. Run `npm test`, then commit and push. Vercel publishes each push by itself.

`npm run connect` also writes EqualView's address into the bus desk's headers, so that only EqualView may show the bus desk inside its **Arrival Bus Desk** tab.

## 4. Connect the three addresses

```shell
npm run connect -- https://<equalview> https://<bus-desk> https://<server> --site-pays
npm test
git add .
git commit -m "Connect the live sites"
git push
```

Render publishes the change by itself. To work on your PC again later, use `npm run connect -- --local`, and do not push that change.

**Keep the server awake.** A free server sleeps after 15 quiet minutes and needs about a minute to wake. The websites never sleep, but the chat waits for the server. For the judging weeks, use a paid plan for the server, or let a free uptime monitor open `https://<server>/api/health` every 10 minutes.

If the server or the key ever fails, visitors can still connect their own AI model in the chat panel.

## 5. Test like a judge

1. Open the site in a private window, with no key, and ask each question from the README.
2. Open both sites on a phone.
3. Run the challenge's own check from its repository. It must end with `Result: PASS`:

```shell
node conformance/check_site.mjs https://<equalview>/
node conformance/check_site.mjs https://<bus-desk>/
```

## 6. Video and entry

1. Record the video with `docs/video-script.md` and make it **Public** on YouTube.
2. On Devpost, create the project now as a draft, and paste the text from `docs/DEVPOST/ONE-PAGER.md`. Work through `docs/DEVPOST/FINAL-CHECKLIST.md` before you submit.
3. Submit by 8 January. You can still edit until 11 January 2027, 9:30 pm IST.
4. Keep everything online and unchanged until 19 January, because judges test until 18 January. Afterwards, delete the AI key.

## Good to do

Open a pull request in the challenge repository that adds EqualView to `docs/agentic_websites.md`. Then other sites can find and call it.
