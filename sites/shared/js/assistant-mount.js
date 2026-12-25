// Mounts the agent runtime in a Kabar Posko page. Adapted from the agentify-website
// skill's templates/site.js, so the hub and every posko page share one copy. Each site's
// site.js configures it with its greeting, its dialog words and its own checks.

/**
 * Boots the browser runtime in the page's assistant section and owns the confirmation
 * dialog for the site's irreversible actions.
 */
export class AssistantMount {
  /**
   * The first chat message once the visitor can chat.
   */
  static GREETING = "";

  /**
   * The confirmation dialog's words for each of this page's irreversible actions.
   */
  static DIALOGS = {};

  /**
   * The site's readable details for an irreversible action, or {refusal: reason}.
   *
   * :param _action: The action name.
   * :param _args: The action's arguments.
   * :return: Details by label, {refusal: reason}, or {}.
   */
  static reviewDetails(_action, _args) {
    return {};
  }

  /**
   * Set the site's greeting, dialog words and details function.
   *
   * :param config: {greeting, dialogs, reviewDetails}.
   */
  static configure(config) {
    AssistantMount.GREETING = config.greeting;
    AssistantMount.DIALOGS = config.dialogs;
    AssistantMount.reviewDetails = config.reviewDetails;
  }

  /**
   * Boot the runtime and report the result in the status line. The page keeps working
   * when this fails.
   *
   * :param siteBase: The site's root URL, where agent-manifest.json and runtime/ are.
   * :return: The runtime engine, or null when boot failed.
   */
  static async start(siteBase) {
    const status = document.querySelector("#assistant-status");
    try {
      const { boot } = await import(new URL("runtime/index.js", siteBase).href);
      const booted = await boot("#agent-app", {
        originUrl: new URL(siteBase).href,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      AssistantMount.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = AssistantMount.consent;
      const needsKey = AssistantMount.needsKey(booted.engine);
      status.textContent = needsKey
        ? "The assistant is off until you add an AI key. Searching on this page works without one."
        : "Assistant connected to this page.";
      const setup = document.getElementById("assistant-setup");
      setup.open = !needsKey;
      if (!needsKey) {
        setup.querySelector("summary").textContent = "Show or hide the assistant";
      }
      if (!needsKey) {
        AssistantMount.greet();
      }
      return booted.engine;
    } catch (error) {
      status.textContent = "The assistant could not load. Everything else on this page still works.";
      console.error("Assistant startup failed", error);
      return null;
    }
  }

  /**
   * Tell whether the chat needs the visitor's key before it can answer, as the runtime's
   * "API key required" badge does.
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
   * Replace the runtime's general first chat message with GREETING.
   */
  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) {
      first.textContent = AssistantMount.GREETING;
    }
  }

  /**
   * Ask the visitor to confirm actions before they run. This page's own irreversible
   * actions get this page's dialog; anything else, such as a partner's action, gets the
   * runtime's dialog.
   *
   * :param items: The actions waiting for confirmation, each with action, origin, effect
   *   and arguments.
   * :return: True when the visitor confirms.
   * :raises Error: The site's reason when its check refuses the action, or when a chat
   *   form bundles one of this page's dialog actions with other actions.
   */
  static async review(items) {
    const pageOrigin = new URL(document.URL).origin;
    const ownDialog = item => item.origin === pageOrigin && Object.hasOwn(AssistantMount.DIALOGS, item.action);
    if (items.length > 1) {
      const bundled = items.find(ownDialog);
      if (bundled) {
        throw new Error(`Nothing ran. "${AssistantMount.DIALOGS[bundled.action].confirm}" needs its own confirmation, so ask the assistant to do that on its own.`);
      }
    }
    let confirmed;
    if (items.length === 1 && ownDialog(items[0])) {
      const content = AssistantMount.dialogContent(items[0]);
      if (content.refusal) {
        throw new Error(content.refusal);
      }
      confirmed = await AssistantMount.ask(content);
    } else {
      confirmed = await AssistantMount.defaultReview(items);
    }
    AssistantMount.keepFocusInChat();
    return confirmed;
  }

  /**
   * Show the runtime's consent card for a partner site, focus it while it waits, then
   * put focus back in the chat.
   *
   * :param info: What the card shows.
   * :return: The card's answer: "allow", "always" or "decline".
   */
  static async consent(info) {
    const answer = AssistantMount.defaultConsent(info);
    AssistantMount.focusConsentCard();
    const decision = await answer;
    AssistantMount.keepFocusInChat();
    return decision;
  }

  /**
   * Name the newest consent card after its title and move focus to that title, unless
   * the visitor is typing in one of the page's own forms.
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
    const active = document.activeElement;
    if (active && active !== document.body && !active.closest("#agent-app")) {
      return;
    }
    title.tabIndex = -1;
    title.focus();
  }

  /**
   * Work out what the dialog says for one action. Plain data, so tests can check it.
   *
   * :param item: An action waiting for confirmation.
   * :return: The words, details, exact call text and the site's refusal, if any.
   */
  static dialogContent(item) {
    let details = {};
    try {
      details = AssistantMount.reviewDetails(item.action, item.arguments) || {};
    } catch (error) {
      console.error("Could not add details to the confirmation dialog", error);
    }
    const shown = { ...details };
    delete shown.refusal;
    delete shown.field;
    return {
      ...AssistantMount.DIALOGS[item.action],
      details: shown,
      refusal: details.refusal,
      exact: `${item.action} on ${item.origin} (${item.effect})\n${JSON.stringify(item.arguments, null, 2)}`,
    };
  }

  /**
   * Open the confirmation dialog and wait for the visitor's answer. The page's own forms
   * use it too, so both paths ask the same question.
   *
   * :param content: {title, sentence, confirm, decline, details, exact}.
   * :return: A promise of true when the visitor pressed the confirm button.
   */
  static ask(content) {
    return new Promise(resolve => AssistantMount.openDialog(content, resolve));
  }

  /**
   * Build and open the dialog: a question, a plain sentence, the details, the exact
   * call under "Technical details", and two buttons named after what they do.
   *
   * :param content: What the dialog says.
   * :param resolve: Receives true when the visitor confirms, and false otherwise.
   */
  static openDialog(content, resolve) {
    const dialog = document.createElement("dialog");
    dialog.className = "assistant-review";
    dialog.setAttribute("aria-labelledby", "assistant-review-title");
    const heading = document.createElement("h1");
    heading.id = "assistant-review-title";
    heading.textContent = content.title;
    // Start on the heading, which Enter cannot activate, so a stray Enter confirms nothing.
    heading.tabIndex = -1;
    heading.autofocus = true;
    const sentence = document.createElement("p");
    sentence.textContent = content.sentence;
    dialog.append(heading, sentence);
    const entries = Object.entries(content.details || {});
    const exact = document.createElement("details");
    const exactLabel = document.createElement("summary");
    exactLabel.textContent = "Technical details";
    const exactText = document.createElement("pre");
    exactText.textContent = content.exact;
    exact.append(exactLabel, exactText);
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
      exact.open = true;
    }
    const actions = document.createElement("div");
    actions.className = "assistant-review-actions";
    const confirmButton = document.createElement("button");
    confirmButton.type = "button";
    confirmButton.textContent = content.confirm;
    confirmButton.addEventListener("click", () => dialog.close("confirm"));
    const declineButton = document.createElement("button");
    declineButton.type = "button";
    declineButton.className = "assistant-decline";
    declineButton.textContent = content.decline;
    declineButton.addEventListener("click", () => dialog.close("decline"));
    actions.append(confirmButton, declineButton);
    dialog.addEventListener("close", () => AssistantMount.finishDialog(dialog, resolve));
    dialog.append(exact, actions);
    document.body.append(dialog);
    dialog.showModal();
  }

  /**
   * Remove the closed dialog and report the choice. Escape leaves no return value, which
   * counts as a decline.
   *
   * :param dialog: The dialog that just closed.
   * :param resolve: Receives true when the visitor pressed the confirm button.
   */
  static finishDialog(dialog, resolve) {
    const confirmed = dialog.returnValue === "confirm";
    dialog.returnValue = "";
    dialog.remove();
    resolve(confirmed);
  }

  /**
   * Put focus back in the chat input when a dialog or card left it on the page body.
   */
  static keepFocusInChat() {
    if (document.activeElement === document.body || document.activeElement === null) {
      document.querySelector("#ns-input")?.focus();
    }
  }
}
