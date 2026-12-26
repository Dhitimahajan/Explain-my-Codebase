function mountCopilot(index) {
  const panel = document.querySelector("#copilotPanel"),
    messages = elements.chatMessages;
  const disposeCompanion = mountCompanion(panel);
  const controls = document.createElement("div"),
    evidence = document.createElement("aside");
  controls.className = "threadTools";
  evidence.className = "evidencePane";
  panel.after(evidence);
  document.getElementById("suggestedQuestionsContainer").before(controls);
  controls.innerHTML = `<select aria-label="Conversation history"></select><button>New chat</button>
 <select aria-label="Explanation level"><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select>
 <button>Evidence</button><button hidden>Stop</button><button hidden></button>`;
  const [history, mode] = controls.querySelectorAll("select"),
    [fresh, toggle, stop, chip] = controls.querySelectorAll("button");
  const search = document.createElement("input");
  search.type = "search";
  search.placeholder = "Search chats…";
  search.setAttribute("aria-label", "Search chats");
  const matches = document.createElement("div");
  matches.className = "threadResults";
  controls.append(search, matches);
  function filter() {
    matches.replaceChildren();
    const term = search.value.trim().toLowerCase();
    matches.hidden = !term;
    if (!term) return;
    for (const [id, turns] of Object.entries(threads).reverse()) {
      const hit = turns.find(item => (item.query + " " + item.answer).toLowerCase().includes(term));
      if (hit) action(matches, hit.query.slice(0, 90), () => restore(id));
    }
    if (!matches.childElementCount) text(matches, "small", "No matching conversations in this snapshot.");
  }
  search.oninput = filter;
  search.onkeydown = event => {
    if (event.key === "Escape") { search.value = ""; filter(); }
  };
  matches.hidden = true;
  mode.value = ["Beginner", "Intermediate", "Advanced"].includes(state.level)
    ? state.level
    : "Intermediate";
  const url = "/api/chat/" + state.repoId;
  let threads = {},
    key = crypto.randomUUID(),
    controller;
  const text = (host, tag, value) => {
    const el = document.createElement(tag);
    el.textContent = value;
    host.append(el);
    return el;
  };
  function action(host, label, click) {
    const b = text(host, "button", label);
    b.onclick = click;
    return b;
  }
  function show(on) {
    evidence.hidden = !on;
    toggle.textContent = on ? "Hide evidence" : "Evidence";
    if (narrowStudio.matches) panel.inert = on;
    else panel.inert = false;
    toggle.setAttribute("aria-expanded", on);
  }
  evidence.id = "sourceEvidence";
  evidence.setAttribute("aria-label", "Source evidence");
  toggle.setAttribute("aria-controls", evidence.id);
  function closeEvidence() {
    show(false);
    toggle.focus();
  }
  function expandEvidence() {
    show(true);
    if (narrowStudio.matches) evidence.querySelector(".paneClose")?.focus();
  }
  toggle.onclick = () => evidence.hidden ? expandEvidence() : closeEvidence();
  evidence.onkeydown = e => { if (e.key === "Escape") closeEvidence(); };
  const compact = () => show(!narrowStudio.matches);
  narrowStudio.addEventListener("change", compact);
  function proof(data) {
    evidence.replaceChildren();
    action(evidence, "Close", closeEvidence).className = "paneClose";
    text(evidence, "h3", "Source evidence");
    if (!data?.citations.length) {
      text(
        evidence,
        "p",
        "Source matches will appear here when an answer has verifiable references.",
      );
      return;
    }
    const badge = text(
      evidence,
      "small",
      "Snapshot · " + data.revision.slice(7, 19),
    );
    badge.title = data.revision;
    if (data.steps.length) {
      text(evidence, "h4", "Static call path");
      const sites = data.steps
        .map((id) => index.edges.find((e) => e.id === id))
        .filter(Boolean);
      const lane=text(evidence,"div","");
      lane.className="siteLane";
      for (const e of sites)
        action(lane, e.caller + " → " + e.name + " · " + e.confidence, () =>
          openFileInViewer(e.path, e.start, e.end),
        );
      if (sites.length)
        action(evidence, "Play on graph", () => {
          navigateStudio(6);
          lab.trace(sites[0]);
        }).className = "primary";
    }
    text(evidence, "h4", "Matched code");
    for (const ref of data.citations) {
      action(evidence, ref.preview, () =>
        openFileInViewer(ref.file_path, ref.start_line, ref.end_line),
      );
      const box = text(evidence, "pre", ""),
        code = text(box, "code", ref.snippet);
      box.dataset.line="L"+ref.start_line+"–"+ref.end_line;
      const ext = ref.file_path.split(".").pop(),
        lang = {
          py: "python",
          js: "javascript",
          ts: "typescript",
          jsx: "jsx",
          tsx: "tsx",
        }[ext];
      if (lang && window.Prism?.languages[lang]) {
        code.className = "language-" + lang;
        Prism.highlightElement(code);
      }
      action(evidence, "Copy excerpt", () => copyStudio(ref.snippet));
    }
    const related = index.edges.filter(
      (e) =>
        e.target &&
        data.citations.some(
          (c) => c.file_path === e.path || c.file_path === e.target,
        ),
    );
    if (related.length) text(evidence, "h4", "Related sites");
    for (const e of related.slice(0, 10))
      action(evidence, e.path + ":" + e.start + " → " + e.target, () =>
        openFileInViewer(e.path, e.start, e.end),
      );
    evidence.scrollTop = 0;
  }
  function draw(data, bubble) {
    if (data.revision !== index.revision)
      throw Error("Source changed. Reopen your analysis.");
    const body = bubble.querySelector(".markdown-body");
    body.innerHTML = renderMarkdown(data.answer);
    for (const block of body.querySelectorAll("pre code")) {
      if (window.Prism && block.textContent.length < 5000)
        Prism.highlightElement(block);
      action(block.parentElement, "Copy code", () =>
        copyStudio(block.textContent),
      );
    }
    for (const c of data.citations) {
      if (
        c.revision !== index.revision ||
        !index.files.some(
          (f) =>
            f.path === c.file_path &&
            c.start_line >= 1 &&
            c.start_line <= c.end_line &&
            c.end_line <= f.lines,
        )
      )
        continue;
      action(body, c.preview, () =>
        openFileInViewer(c.file_path, c.start_line, c.end_line),
      ).className = "citation-link";
    }
    const sites = data.steps.map(id => index.edges.find(edge => edge.id === id)).filter(Boolean);
    if (sites.length) {
      const diagram = text(body, "details", "");
      diagram.className = "answerMap";
      text(diagram, "summary", "Explore static path · " + sites.length);
      const lane = text(diagram, "div", "");
      for (const site of sites) {
        const jump = action(lane, site.caller + " → " + site.name, () =>
          openFileInViewer(site.path, site.start, site.end));
        text(jump, "small", site.confidence + " · L" + site.start);
      }
      action(diagram, "Trace in Architecture Lab", () => {
        navigateStudio(6);
        lab.trace(sites[0]);
      });
    }
    const first = data.citations[0];
    if (first) {
      const follow = text(body, "div", "");
      follow.className = "nextQuestions";
      for (const [label, prompt] of [
        ["Break it down", "Explain this more simply"],
        ["Check a boundary", "Suggest a boundary test for this selection"],
        ["Reveal answer", "Show the answer"],
      ]) {
        if (label === "Reveal answer" && !data.answer.startsWith("**Hint**")) continue;
        action(follow, label, () => {
          state.selection = {path:first.file_path, start:first.start_line, end:first.end_line, revision:index.revision};
          context();
          elements.chatInput.value = prompt;
          elements.chatInput.focus();
        });
      }
    }
    const foot = text(body, "footer", "");
    text(foot, "strong", data.provider === "Local source analysis" ? data.provider : "Model · " + data.provider);
    if (data.citations.length) action(foot, "Save to journal", () => learning?.clip(data));
    action(foot, "Copy answer", () => copyStudio(data.answer));
    if (data.citations.length)
      action(foot, "Inspect evidence", () => {
        proof(data);
        expandEvidence();
      });
    proof(data);
    messages.scrollTop = messages.scrollHeight;
  }
  function select() {
    history.replaceChildren();
    for (const id of new Set([key, ...Object.keys(threads).reverse()])) {
      const title = threads[id]?.[0]?.query || "New conversation";
      const option = new Option(title.length > 54 ? title.slice(0, 54) + "…" : title, id);
      option.title = title;
      history.add(option);
    }
    history.value = key;
    history.title = history.selectedOptions[0]?.title || "New conversation";
    document.getElementById("suggestedQuestionsContainer").hidden =
      !!threads[key]?.length;
  }
  function context() {
    const c = state.selection;
    chip.hidden = !c;
    chip.textContent = c ? c.path + ":" + c.start + "–" + c.end + " ×" : "";
  }
  chip.onclick = () => {
    state.selection = null;
    context();
  };
  function restore(id) {
    search.value = "";
    filter();
    key = id;
    messages.replaceChildren();
    proof(null);
    select();
    chip.click();
    elements.chatInput.value = "";
    for (const data of threads[key] || []) {
      addUserMessage(data.query);
      draw(data, addBotMessage(""));
    }
    elements.chatInput.focus();
  }
  fresh.onclick = () => restore(crypto.randomUUID());
  history.onchange = () => restore(history.value);
  stop.onclick = () => controller?.abort();
  async function clear() {
    const id = key;
    const res = await analyzerFetch(url + "/clear/" + id, { method: "POST" });
    if (!res.ok) return showToast("Could not clear history", "error");
    delete threads[id];
    if (key === id) fresh.click();
  }
  async function submit(query) {
    if (controller) return;
    controller = new AbortController();
    search.value = "";
    filter();
    search.disabled = history.disabled = fresh.disabled = elements.clearChatBtn.disabled = true;
    document.getElementById("suggestedQuestionsContainer").hidden = true;
    stop.hidden = false;
    addUserMessage(query);
    elements.chatInput.value = "";
    const bubble = addBotMessage("Checking the indexed source…");
    bubble.setAttribute("role", "status");
    try {
      const pending = [];
      const res = await analyzerFetch("/api/chat/query", {
        onProgress(event) {
          if (event.stage !== "observation") return;
          pending.push(event.text);
          bubble.querySelector(".markdown-body").textContent =
            "Model draft · checking sources…\n" + pending.join("\n");
        },
        method: "POST",
        body: JSON.stringify({
          repo_id: state.repoId,
          query,
          mode: mode.value,
          selection: state.selection,
          thread: key,
        }),
        signal: controller.signal,
      });
      if (!res.ok)
        throw Error(
          res.status === 409
            ? "Source revision changed."
            : "Question unavailable. Try again.",
        );
      const data = await res.json();
      if (!bubble.isConnected) return;
      draw(data, bubble);
      if (!threads[key] && Object.keys(threads).length >= 8)
        delete threads[Object.keys(threads)[0]];
      threads[key] = [...(threads[key] || []), data].slice(-12);
      select();
    } catch (err) {
      const body = bubble.querySelector(".markdown-body");
      body.textContent =
        err.name === "AbortError" ? "Request stopped. " : err.message + " ";
      action(body, "Retry", () => submit(query));
    } finally {
      if (controls.isConnected)
        search.disabled = history.disabled =
          fresh.disabled =
          elements.clearChatBtn.disabled =
            false;
      stop.hidden = true;
      controller = null;
    }
  }
  async function init() {
    const initial = key;
    try {
      const res = await analyzerFetch(url + "/threads");
      if (!res.ok) throw Error();
      const prior = await res.json();
      if (
        !controls.isConnected ||
        controller ||
        key !== initial ||
        threads[key]
      )
        return;
      threads = prior;
      if (Object.keys(prior).length && !state.selection) {
        const last = Object.keys(prior).at(-1);
        restore(last);
      } else select();
    } catch {
      if (controls.isConnected)
        showToast("Conversation history unavailable", "error");
    }
  }
  select();
  proof(null);
  show(!narrowStudio.matches);
  context();
  init();
  return {
    submit,
    context,
    clear,
    dispose() {
      controller?.abort();
      panel.inert = false;
      narrowStudio.removeEventListener("change", compact);
      disposeCompanion();
      controls.remove();
      evidence.remove();
      elements.clearChatBtn.disabled = false;
    },
  };
}
