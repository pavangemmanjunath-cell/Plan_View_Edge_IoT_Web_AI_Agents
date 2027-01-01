// Mounts the assistant inside the existing page. Load it with:
//   <script type="module" src="site.js"></script>
// The page needs the mount markup from assistant-section.html.
// Adapted from the agentify-website template (Apache 2.0). Ops is the module the control room uses.
import { Ops } from "./src/ops.js";
import { ChatFollow } from "./chat-follow.js";

/**
 * Boots the browser runtime in the page's assistant section.
 *
 * It points the runtime at this folder, so the manifest, network and actions load from
 * the same place as the page. Before each irreversible action, it shows its own
 * confirmation dialog, written for the visitor.
 */
export class AssistantMount {
  /**
   * The first chat message once the visitor has a key: what the assistant can do here.
   */
  static GREETING = "Welcome. I can find your family a quiet hour, tell you when to leave home, give you the next pod if you are late, and tell staff what to do when people come without one. I can also forecast a festival day, cut its energy use, run a safety drill, or ask the bus desk to space out arrivals. Write in any language. I ask you before anything changes.";

  /**
   * The confirmation dialog's words for each irreversible action. Name each button after
   * what it does, so that "Cancel" never has two meanings.
   */
  static DIALOGS = {
    "book_visit_time": {title: "Take this time?", sentence: "This makes a sample pass. No real place is booked.", confirm: "Take this time", decline: "Look again"},
    "move_visit_time": {title: "Move this pass?", sentence: "The old hour is released to the waiting list.", confirm: "Move the pass", decline: "Keep the old time"},
    "take_next_pod": {title: "Take the next pod?", sentence: "Your pass keeps its code and moves to the next pod with room.", confirm: "Take the next pod", decline: "Keep the old time"},
    "cancel_visit": {title: "Cancel this pass?", sentence: "Its places go to families on the waiting list.", confirm: "Cancel the pass", decline: "Keep the pass"},
    "join_waiting_list": {title: "Join the waiting list?", sentence: "You get the first cancelled places on this day.", confirm: "Join", decline: "Don't join"},
    "set_crowd_level": {title: "Change the crowd?", sentence: "The simulation will use this arrival rate, and the crowd rule will adjust.", confirm: "Change the crowd", decline: "Keep it"},
    "set_free_view": {title: "Fix the free viewing time?", sentence: "This takes over from the crowd rule for every free ticket.", confirm: "Fix this time", decline: "Keep the crowd rule"},
    "set_level_control": {title: "Change this rail level?", sentence: "Every pod on the level follows at once. Restart a stopped level only when everyone is seated.", confirm: "Change the level", decline: "Leave it as it is"},
    "switch_device": {title: "Switch this device?", sentence: "It changes for the whole site at once.", confirm: "Switch it", decline: "Leave it"},
    "rest_quiet_levels": {title: "Rest the quiet levels?", sentence: "They take no new pods. Families already there finish their visit.", confirm: "Rest them", decline: "Keep them open"},
    "test_power_cut": {title: "Start a power cut drill?", sentence: "In the simulation, the grid fails. Every level slows down and takes no new pods.", confirm: "Start the drill", decline: "No drill"},
    "restore_grid_power": {title: "Run every level again?", sentence: "Do this only when staff say that everyone is seated.", confirm: "Everyone is seated, run", decline: "Not yet"},
    "raise_test_alarms": {title: "Start this drill?", sentence: "Simulated pods will raise these alarms. The planner will suggest a response and wait for you.", confirm: "Start the drill", decline: "No drill"},
    "run_alarm_plan": {title: "Send the pods and teams?", sentence: "Each pod leaves by the lift below, and the team meets it there.", confirm: "Send them", decline: "Don't send"},
    "send_journey_updates": {title: "Send journey alerts to the phone?", sentence: "The simulated phone on the My journey tab gets each stage of the visit. No real phone or message.", confirm: "Send the alerts", decline: "Not now"},
  };

  /**
   * Boot the runtime and report the result in the status line.
   *
   * :return: The runtime engine, or null when boot failed.
   */
  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      // Load the runtime here, so a missing or broken runtime is reported too.
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      AssistantMount.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = AssistantMount.consent;
      // The chat grows with the page, so the page scrolls to show new messages.
      ChatFollow.start(document.querySelector("#agent-app"));
      AssistantMount.foldSettings();
      AssistantMount.whoPays(booted.engine);
      const needsKey = AssistantMount.needsKey(booted.engine);
      status.textContent = needsKey
        ? "To start, connect an AI model below. A free one works."
        : "Agents are connected to this page.";
      if (needsKey) AssistantMount.linkConnectPage(status);
      if (!needsKey) {
        AssistantMount.greet();
      }
      window.dispatchEvent(new Event("agents-ready"));
      return booted.engine;
    } catch (error) {
      // The page must keep working without the assistant.
      window.dispatchEvent(new Event("agents-ready"));
      status.textContent = "The assistant could not load. You can still use the page directly.";
      console.error("Assistant startup failed", error);
      return null;
    }
  }

  /** Point to the page where a visitor connects their own key from any provider. */
  static linkConnectPage(status) {
    const link = document.createElement("a");
    link.href = "connect.html";
    link.textContent = "Or use your own key from any provider";
    status.append(" ", link, ".");
  }

  /** Close the model settings once a model is connected, so the chat comes into view. */
  static foldSettings() {
    const badge = document.querySelector("#agent-app .ns-llmbadge");
    const settings = document.querySelector(".assistant-settings");
    if (!badge || !settings) return;
    let was = false;
    const look = () => {
      const ready = badge.classList.contains("real") || badge.classList.contains("pending");
      if (ready && !was) {
        settings.open = false;
        document.querySelector("#assistant-status").textContent = "Connected. Ask in any language.";
        AssistantMount.greet();
      }
      was = ready;
    };
    new MutationObserver(look).observe(badge, {attributes: true, childList: true, characterData: true, subtree: true});
    look();
  }

  /** Say where messages go when this site pays for the AI model. The page's own text covers a visitor's own key. */
  static whoPays(engine) {
    const note = document.querySelector(".assistant-note");
    if (note && engine.publisherFundedLLM) note.textContent = "Agents run in your browser. This site pays for the AI model, so you need no key. Your messages and the page data they read go through this site's server to its AI provider. The server does not store them. You confirm every change before it happens.";
  }

  /**
   * Tell whether the chat needs the visitor's key before it can answer. This is the same
   * test as the runtime's "API key required" badge in runtime/ui.js.
   *
   * :param engine: The runtime's engine.
   * :return: True when the site uses a real model, does not pay for it, and has no key.
   */
  static needsKey(engine) {
    return !engine.mockLLM
      && !engine.publisherFundedLLM
      && (!engine.byokKey || engine.byokKey === "demo");
  }

  /**
   * Replace the runtime's general first chat message with GREETING. "New chat" keeps the
   * first message, so the greeting stays for the whole visit.
   */
  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) {
      first.textContent = AssistantMount.GREETING;
    }
  }

  /**
   * Ask the visitor to confirm actions before they run. One of this page's actions listed
   * in DIALOGS gets this page's dialog. Anything else, such as a partner site's action,
   * gets the runtime's own dialog.
   *
   * :param items: The actions waiting for confirmation, each with action, origin, effect
   *   and arguments.
   * :return: True when the visitor confirms.
   * :raises Error: The site's reason, when its own check refuses the action, or when a
   *   chat form bundles one of this page's DIALOGS actions with other actions.
   */
  static async review(items) {
    let confirmed = false;
    const pageOrigin = new URL(document.URL).origin;
    // This page's dialog shows one action with its details and runs the site's own check.
    // A chat form that bundles such an action with others would skip both, so nothing
    // runs.
    if (items.length > 1) {
      for (const item of items) {
        if (item.origin === pageOrigin && Object.hasOwn(AssistantMount.DIALOGS, item.action)) {
          throw new Error(`Nothing ran. "${AssistantMount.DIALOGS[item.action].confirm}" needs its own confirmation, so ask the assistant to do that on its own.`);
        }
      }
    }
    // A partner's action can have the same name as one of this page's. It gets the
    // runtime's dialog, which names the partner's origin, and this page's check never runs.
    const own = items.length === 1 && items[0].origin === pageOrigin;
    if (own && Object.hasOwn(AssistantMount.DIALOGS, items[0].action)) {
      const content = AssistantMount.dialogContent(items[0]);
      if (content.refusal) {
        // A dialog would offer a button that cannot work. The runtime runs nothing
        // and gives the agent this reason as an "Error from tool" message.
        throw new Error(content.refusal);
      }
      confirmed = await new Promise(AssistantMount.openDialog.bind(null, content));
    } else {
      confirmed = await AssistantMount.defaultReview(items);
    }
    AssistantMount.keepFocusInChat();
    return confirmed;
  }

  /**
   * Ask the visitor, with the runtime's consent card, whether to contact a partner site.
   * Focus the card while it waits, then put focus back in the chat.
   *
   * :param info: What the card shows, such as the partner's label and host and the request.
   * :return: The card's answer, unchanged: "allow", "always" or "decline". The runtime
   *   declines the call when this returns anything else.
   */
  static async consent(info) {
    // defaultConsent() adds the card at once. The card has no role, and the stylesheet
    // hides the status line while it waits, so name the card and focus its title.
    const answer = AssistantMount.defaultConsent(info);
    AssistantMount.focusConsentCard();
    const decision = await answer;
    // Answering the card removes its buttons, so focus may fall to the page body.
    AssistantMount.keepFocusInChat();
    return decision;
  }

  /**
   * Name the newest consent card after its title, for screen readers. Move focus to that
   * title when focus is in the chat or on the page body, not from the page's own form.
   */
  static focusConsentCard() {
    const cards = document.querySelectorAll("#ns-msgs .ns-consent");
    const card = cards[cards.length - 1];
    const title = card ? card.querySelector(".ns-consent-title") : null;
    if (!title) {
      return;
    }
    card.setAttribute("role", "group");
    card.setAttribute("aria-label", title.textContent);
    // A visitor typing in the page's own form keeps focus, and their keystrokes.
    const active = document.activeElement;
    if (active && active !== document.body && !active.closest("#agent-app")) {
      return;
    }
    // tabIndex -1 lets the title take focus. Enter cannot activate a title, so a stray
    // Enter answers nothing.
    title.tabIndex = -1;
    title.focus();
  }

  /**
   * Work out what the dialog says for one action: its words from DIALOGS, the readable
   * details and the exact call. This is plain data, so tests can check it.
   *
   * :param item: An action waiting for confirmation, with action, origin, effect and
   *   arguments.
   * :return: The title, sentence, button labels, details, exact call text and the
   *   site's refusal, if any.
   */
  static dialogContent(item) {
    let details = {};
    try {
      details = AssistantMount.reviewDetails(item.action, item.arguments) || {};
    } catch (error) {
      // The dialog then opens the exact call, and the visitor decides.
      console.error("Could not add details to the confirmation dialog", error);
    }
    return {
      ...AssistantMount.DIALOGS[item.action],
      details: details,
      refusal: details.refusal,
      exact: `${item.action} on ${item.origin} (${item.effect})\n${JSON.stringify(item.arguments, null, 2)}`,
    };
  }

  /**
   * Readable details for the dialog, from the site's own read-only checks.
   * {refusal} means the site would refuse, so no dialog opens and the agent gets the reason.
   */
  static reviewDetails(action, args) {
    const queue = Ops.queue;
    if (action === "book_visit_time") {
      const check = queue.checkBook(args);
      return check.ok ? {"Date": args.date, "Hour": `from ${args.hour}:00`, "People": String(args.people)} : {refusal: check.reason};
    }
    if (action === "move_visit_time") {
      const check = queue.checkMove(args);
      return check.ok ? {"Now": check.from, "New": check.to, "People": String(check.people)} : {refusal: check.reason};
    }
    if (action === "take_next_pod") {
      const check = queue.checkNext(args);
      return check.ok ? {"Pass": check.pass, "Old pod": `${check.was.date}, ${check.was.podTime}`, "Next pod": `${check.next.date}, ${check.next.time}`, "People": String(check.people)} : {refusal: check.reason};
    }
    if (action === "cancel_visit") {
      const found = queue.get(args.pass);
      return !found.ok ? {refusal: found.reason} : found.status !== "valid" ? {refusal: `This pass is ${found.status}.`} : {"Pass": found.pass, "Date": found.date, "Hour": found.time, "People": String(found.people)};
    }
    if (action === "join_waiting_list") return {"Date": args.date, "People": String(args.people)};
    if (action === "send_journey_updates") {
      const check = Ops.journeys.check(args);
      return check.ok ? {"Pass": check.pass, "Pod": check.pod, "Visit": check.visit, ...(check.practiceFault ? {"Drill": "the pod reports a fault"} : {})} : {refusal: check.reason};
    }
    const status = Ops.status();
    if (!status.ok) return {refusal: status.reason};
    if (action === "set_crowd_level") return {"Now": `${status.crowd.arrivingPerHour} people an hour`, "New": `${args.peoplePerHour} people an hour`, "Gallery can serve": `${status.crowd.galleryCanServePerHour} an hour`};
    if (action === "set_free_view") {
      if (args.seconds < 60 || args.seconds > 120) return {refusal: "Free viewing time must be from 60 to 120 seconds."};
      return {"Now": `${status.crowd.freeViewSeconds} seconds`, "New": `${args.seconds} seconds`};
    }
    if (action === "set_level_control") {
      const check = Ops.checkLevel(args);
      if (!check.ok) return {refusal: check.reason};
      const now = status.levels[args.level - 1];
      const words = {run: "run", half: "half speed", stop: "stop"};
      return {"Level": String(args.level), "Now": `${now.movement}, ${now.openToNewPods ? "open" : "closed"} to new pods, ${now.pods} pods`, ...(args.movement ? {"New movement": words[args.movement]} : {}), ...(args.openToNewPods === undefined ? {} : {"New pods": args.openToNewPods ? "allowed" : "not allowed"})};
    }
    if (action === "switch_device") {
      const check = Ops.checkDevice(args.device, args.on);
      return check.ok ? {"Device": check.name, "Where": check.where, "New": args.on ? "on" : "off", "Power": `${check.kw} kW`} : {refusal: check.reason};
    }
    if (action === "test_power_cut") {
      const check = Ops.checkCut();
      return check.ok ? {"Levels": String(check.levels), "Pods on the rails": String(check.pods), "This is": "a drill in the simulation"} : {refusal: check.reason};
    }
    if (action === "restore_grid_power") {
      const check = Ops.checkBack();
      return check.ok ? {"Levels to run": String(check.levels)} : {refusal: check.reason};
    }
    if (action === "rest_quiet_levels") {
      const check = Ops.checkRest();
      return check.ok ? {"Levels to rest": check.rest.join(", "), "Levels still open": String(check.levelsNeeded), "Arriving now": `${status.crowd.arrivingPerHour} people an hour`} : {refusal: check.reason};
    }
    if (action === "raise_test_alarms") return Ops.scene ? {"Alarms": args.types.join(", "), "This is": "a drill in the simulation"} : {refusal: "Alarms need the 3D view, which this device could not start."};
    if (action === "run_alarm_plan") {
      const plan = Ops.checkPlan(args.planId);
      if (!plan.ok) return {refusal: plan.reason};
      return Object.fromEntries(plan.steps.map(x => [`Pod ${x.pod}, ${x.alarm}`, `${x.lift} lift, met by ${x.team}, about ${x.secondsUntilBothThere} s`]));
    }
    return {};
  }

  /**
   * Open the confirmation dialog: a question, a plain sentence, the readable details,
   * the exact call under "Technical details", and two buttons.
   *
   * :param content: What the dialog says, from dialogContent().
   * :param resolve: Receives true when the visitor confirms, and false otherwise.
   */
  static openDialog(content, resolve) {
    const dialog = document.createElement("dialog");
    dialog.className = "assistant-review";
    dialog.setAttribute("aria-labelledby", "assistant-review-title");
    const heading = document.createElement("h2");
    heading.id = "assistant-review-title";
    heading.textContent = content.title;
    // Start on the heading, which Enter cannot activate, so a stray Enter confirms nothing.
    heading.tabIndex = -1;
    heading.autofocus = true;
    const sentence = document.createElement("p");
    sentence.textContent = content.sentence;
    dialog.append(heading, sentence);
    const exact = document.createElement("details");
    const exactLabel = document.createElement("summary");
    exactLabel.textContent = "Technical details";
    const exactText = document.createElement("pre");
    exactText.textContent = content.exact;
    exact.append(exactLabel, exactText);
    const entries = Object.entries(content.details);
    if (entries.length) {
      const list = document.createElement("dl");
      for (const [label, value] of entries) {
        const term = document.createElement("dt");
        term.textContent = label;
        const description = document.createElement("dd");
        description.textContent = String(value);
        list.append(term, description);
      }
      dialog.append(list);
    } else {
      // Without readable details, open the exact call, so the visitor still sees it.
      exact.open = true;
    }
    const confirmButton = document.createElement("button");
    confirmButton.textContent = content.confirm;
    confirmButton.addEventListener("click", dialog.close.bind(dialog, "confirm"));
    const declineButton = document.createElement("button");
    declineButton.className = "assistant-decline";
    declineButton.textContent = content.decline;
    declineButton.addEventListener("click", dialog.close.bind(dialog, "decline"));
    // Escape also closes the dialog, without "confirm".
    dialog.addEventListener("close", AssistantMount.finishDialog.bind(null, dialog, resolve));
    dialog.append(exact, confirmButton, declineButton);
    document.body.append(dialog);
    dialog.showModal();
  }

  /**
   * Remove the closed dialog and report the visitor's choice.
   *
   * :param dialog: The dialog that just closed.
   * :param resolve: Receives true when the visitor pressed the confirm button.
   */
  static finishDialog(dialog, resolve) {
    dialog.remove();
    resolve(dialog.returnValue === "confirm");
  }

  /**
   * Put focus back in the chat input when a dialog or the consent card left it on the
   * page body. A chat form disables its controls when it is sent, so focus can fall to
   * the body, and the next Tab would start at the top of the page.
   */
  static keepFocusInChat() {
    if (document.activeElement === document.body || document.activeElement === null) {
      document.querySelector("#ns-input")?.focus();
    }
  }
}

// Boot only in a browser. Node tests import this file to check the dialog's words.
if (typeof window !== "undefined") {
  await AssistantMount.start();
}
