function mountCompanion(panel) {
  const launch = document.createElement("button");
  launch.className = "companionName";
  launch.setAttribute("aria-haspopup", "dialog");
  launch.setAttribute("aria-label", "Personalize assistant");
  panel.querySelector("div span").replaceWith(launch);
  launch.previousElementSibling.classList.add("codieGlyph");
  const dialog = document.createElement("dialog");
  dialog.className = "companionSheet";
  dialog.setAttribute("aria-labelledby", "companionTitle");
  dialog.innerHTML = `<form>
    <small>Codebase Copilot</small><h2 id="companionTitle">Your companion</h2>
    <label>Assistant name<input name="name" maxlength="32" placeholder="Codie" autocomplete="off"></label>
    <label>Communication<select name="tone">
    <option value="Adaptive">Automatic · match my tone</option><option>Professional</option><option>Casual</option>
    <option>Beginner-friendly</option><option>Humorous</option><option>Gen Z</option><option>Hinglish</option></select></label>
    <p>Automatic follows your wording when a model is connected. Choose a style above to override it.</p>
    <label>Teaching style<select name="style"><option>Balanced</option><option>Hint first</option>
    <option>Direct</option><option>Step by step</option></select></label>
    <details><summary>Private learning memory</summary>
    <label>Use memory<select name="enabled"><option value="true">On</option><option value="false">Off · keep saved details</option></select></label>
    <label>Experience<select name="experience"><option>Workspace</option><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label>
    <label>Languages you know<input name="languages" maxlength="200"></label>
    <label>Learning goals<textarea name="goals" maxlength="400"></textarea></label>
    <label>Already studied<textarea name="studied" maxlength="400"></textarea></label>
    <label>Difficult concepts<textarea name="difficulties" maxlength="400"></textarea></label>
    <label>Progress notes<textarea name="progress" maxlength="400"></textarea></label>
    <p>Turning memory off restores default behavior. Deleting removes your preferences and these notes. Chats and Learning Lab records are separate.</p>
    <button type="button" class="eraseMemory">Delete memory</button>
    </details>
    <p>Leave the name blank for Codie. Preferences stay encrypted on this server for your account. Local answers use source rules. Full tone adaptation needs a model.</p>
    <output role="alert"></output><div><button type="button">Cancel</button><button type="button">Save preferences</button></div>
  </form>`;
  panel.append(dialog);
  const form = dialog.querySelector("form");
  let profile;
  const erase = form.querySelector(".eraseMemory");
  function paint(p) {
    profile = p;
    const mode = panel.querySelector('[aria-label="Explanation level"]');
    if (mode) mode.value = p.enabled && p.experience !== "Workspace" ? p.experience :
      (["Beginner","Intermediate","Advanced"].includes(state.level) ? state.level : "Intermediate");
    if (p.enabled === false) p = {name:"Codie"};
    launch.textContent = p.name;
    const settings = document.createElement("small");
    settings.textContent = "Personalize";
    launch.append(settings);
    elements.chatInput.dataset.prompt = elements.chatInput.placeholder = "Ask " + p.name + " about this codebase…";
  }
  const url = "/api/chat/preferences";
  launch.disabled = true;
  paint({name:"Codie", tone:"Adaptive", style:"Balanced"});
  async function load() {
    try {
      const res = await analyzerFetch(url);
      if (!res.ok) throw Error();
      if (dialog.isConnected) paint(await res.json());
    } catch {
      if (dialog.isConnected) showToast("Could not load assistant preferences", "error");
    } finally {
      launch.disabled = false;
    }
  }
  load();
  launch.onclick = () => {
    erase.textContent = "Delete memory";
    for (const key of Object.keys(profile)) form.elements.namedItem(key).value = profile[key];
    form.querySelector("output").textContent = "";
    dialog.showModal();
  };
  form.querySelector(":scope > div button").onclick = () => dialog.close();
  const save = form.querySelector(":scope > div button:last-child");
  erase.onclick = () => {
    if (erase.textContent === "Delete memory") erase.textContent = "Confirm permanent deletion";
    else persist(true);
  };
  save.onclick = () => persist(false);
  async function persist(deleting) {
    save.disabled = erase.disabled = true;
    try {
      const res = await analyzerFetch(deleting ? url + "/erase" : url, {
        method:"POST", body:deleting ? undefined : JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      if (res.status === 422) throw Error("Check your name. Use letters, numbers, spaces or simple punctuation.");
      if (!res.ok) throw Error("Preferences unavailable. Please retry.");
      paint(await res.json());
      dialog.close();
    } catch (err) {
      form.querySelector("output").textContent = err.message;
    } finally {
      save.disabled = erase.disabled = false;
    }
  };
  return () => {
    dialog.remove();
    const label = document.createElement("span");
    label.textContent = "Codebase Copilot";
    launch.replaceWith(label);
  };
}
