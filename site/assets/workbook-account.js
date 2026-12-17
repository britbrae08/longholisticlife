(async () => {
  "use strict";
  const $ = selector => document.querySelector(selector);
  const page = document.body.dataset.page;
  const dashboard = page === "dashboard";
  const login = page === "login";
  const unit = document.body.dataset.unit === "true";
  const panel = $(".workbook-menu-panel");
  const tiles = [...document.querySelectorAll(".tile[data-unit]")];
  const complete = $("#mark-complete");
  const notes = $("#notes-list");
  const notesPanel = $("#my-notes");
  let noteRows = [], repaintNotes = () => {};
  const guestKey = "lhl-workbook-v1:progress";
  const progress = "lhl_workbook_progress";
  const highlights = "lhl_workbook_highlights";
  const colors = ["yellow","orange","green","cyan","pink"];
  const element = (tag, text, cls) => {
    const node = document.createElement(tag);
    node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  function button(label, action, cls = "note-action") {
    const b = element("button",label,cls);
    b.type = "button";
    b.onclick = action;
    return b;
  }
  const message = element("p","","workbook-status");
  message.setAttribute("role","status");
  ($(".progress-card") || $(".crumb") || $("main")).after(message);
  if (complete) complete.disabled = true;
  if (dashboard) $("#progress-count").textContent = "Loading progress…";

  // Capture callbacks before the SDK can consume or strip parameters.
  const callbackParams = new URLSearchParams(login ? location.search : "");
  const hashParams = new URLSearchParams(login ? location.hash.slice(1) : "");
  const callbackCode = callbackParams.get("code");
  const tokenHash = callbackParams.get("token_hash");
  const callbackError = callbackParams.get("error_code") || hashParams.get("error_code") ||
    callbackParams.get("error") || hashParams.get("error") ||
    callbackParams.get("error_description") || hashParams.get("error_description");
  const hasCallback = !!(callbackCode || tokenHash || callbackError || hashParams.has("access_token"));
  let verificationMessage = "";
  let client, user, leaving = false, redirecting = false;
  if (login && hasCallback) history.replaceState(null,"","/welcome/login");
  function authMessage(error) {
    const code = String(error?.code || error?.name || error || "").toLowerCase();
    if (/expired|otp_expired/.test(code)) return "This sign-in link or code has expired or already been used. Request a new one.";
    if (/pkce|verifier|flow_state|bad_code/.test(code)) return "This link was opened in a different browser, or the sign-in attempt expired. Request a new link in this browser, or enter the email code if provided.";
    if (/over_email_send_rate_limit/.test(code)) return "The email delivery service has reached its sending limit. If you already received a sign-in email, use its latest link or code. Otherwise, try again once email delivery is available.";
    if (/over_request_rate_limit|rate_limit|429/.test(code) || error?.status === 429) return "Please allow at least 60 seconds between email requests. Use the most recent email you received, or try again shortly.";
    if (/access_denied/.test(code)) return "Sign-in was canceled or denied. Please try again.";
    return "We couldn't verify your sign-in. Request a fresh link or try signing in with Google.";
  }
  const table = name => client.from(name);
  const own = name => table(name).select("*").eq("user_id",user.id);
  async function checked(query) {
    const {data,error} = await query;
    if (error) throw error;
    return data;
  }
  function guest() {
    try {
      const state = JSON.parse(localStorage.getItem(guestKey));
      if (Array.isArray(state?.done)) return state;
    } catch {}
    return {done:[],last:null};
  }
  function sdk() {
    return new Promise((resolve,reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0";
      script.crossOrigin = "anonymous";
      script.referrerPolicy = "no-referrer";
      script.onload = () => resolve(window.supabase);
      script.onerror = reject;
      document.head.append(script);
    });
  }
  async function connect() {
    const config = await (await fetch("/api/workbook-auth-config",{cache:"no-store"})).json();
    if (!config.enabled) throw Error("No configuration");
    const lib = await sdk();
    client = lib.createClient(config.url,config.publishableKey,{auth:{
      flowType:"pkce",persistSession:true,autoRefreshToken:true,
      detectSessionInUrl:false,storageKey:"lhl-workbook-auth-v1"
    }});
    if (login && hasCallback) {
      if (callbackError) verificationMessage = authMessage(callbackError);
      else if (callbackCode) {
        try {
          const flowId = callbackParams.get("sb_flow_id");
          const result = await checked(client.auth.exchangeCodeForSession(callbackCode, flowId ? {flowId} : undefined));
          if (result?.session) { user = result.session.user; redirecting = true; location.replace("/welcome"); return; }
          verificationMessage = authMessage();
        } catch (error) { verificationMessage = authMessage(error); }
      } else if (hashParams.has("access_token")) {
        verificationMessage = "This older sign-in link is not supported. Request a fresh link or use your email code.";
      }
    }
    const {data,error} = await client.auth.getSession();
    if (error) throw error;
    user = data.session?.user;
    // Refreshing an access token does not require a new login or a page reload.
    // Let Supabase maintain its persistent session and only reload on a real account change.
    client.auth.onAuthStateChange((event,session) => {
      if (leaving || redirecting || event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED") return;
      if (session?.user?.id === user?.id) return;
      if (event === "SIGNED_OUT" || (session?.user && session.user.id !== user?.id)) {
        if (login && session) location.replace("/welcome");
        else location.reload();
      }
    });
  }
  async function signOut() {
    leaving = true;
    try {
      await checked(client.auth.signOut({scope:"local"}));
      location.replace("/welcome");
    } catch {
      leaving = false;
      message.textContent = "Unable to sign out. Check your connection and try again.";
      message.scrollIntoView();
    }
  }
  function accountMenu() {
    if (!panel) return;
    const link = panel.querySelector('a[href="/welcome/login"]');
    if (user && link) link.textContent = "My Account";
    if (user) {
      const shortcut = element("a","My Notes");
      shortcut.href = notesPanel ? "#my-notes" : "/welcome#my-notes";
      panel.append(shortcut,button("Sign Out",signOut,"workbook-exit"));
      shortcut.onclick = () => {
        panel.closest("details").open = false;
        if (notesPanel) { notesPanel.open = true; notesPanel.scrollIntoView({block:"start"}); }
      };
    }
  }
  function showLogin() {
    const status = $("#auth-status");
    function clearSentStyle() { status.classList.remove("auth-email-sent"); }
    function showEmailSent() {
      const heading = element("strong","Check your inbox!","email-sent-heading");
      const instructions = element("span","Open your sign-in link in this browser, or enter the verification code below if your email includes one.","email-sent-instructions");
      const hint = element("span","Can't find the email? Check your spam or junk folder.","email-sent-hint");
      status.classList.add("auth-email-sent");
      status.hidden = false;
      status.replaceChildren(heading,instructions,hint);
      const rect = status.getBoundingClientRect();
      if (rect.top < 0 || rect.bottom > window.innerHeight) {
        status.scrollIntoView({block:"center",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
      }
    }
    // A deliberate click prevents automatic link previews from redeeming email tokens.
    if (tokenHash && !callbackError && !user) {
      status.hidden = false;
      status.textContent = "Your email link is ready. Confirm to sign in.";
      const verify = button("Confirm sign-in",async () => {
        verify.disabled = true;
        try {
          const result = await checked(client.auth.verifyOtp({token_hash:tokenHash,type:"email"}));
          if (!result?.session) throw Error("No session");
          location.replace("/welcome");
        } catch (error) {
          status.textContent = authMessage(error);
          verify.remove();
          // An expired confirmation must not leave the email controls disabled.
          const retry = element("a","Request a new sign-in link","button secondary auth-button");
          retry.href = "/welcome/login";
          status.after(retry);
        }
      },"button auth-button");
      status.after(verify);
      return;
    }
    if (user) {
      if (!verificationMessage && hasCallback) return location.replace("/welcome");
      $("#auth-title").textContent = "My Account";
      document.title = "My Account | NEW CREATION Workbook";
      for (const n of document.querySelectorAll(".auth-lead,#auth-methods,.auth-card > .auth-small,.auth-card > .auth-back,#auth-status")) n.hidden = true;
      $("#auth-account").hidden = false;
      $("#account-email").textContent = user.email;
      $("#sign-out").onclick = signOut;
      if (verificationMessage) { status.hidden = false; status.textContent = verificationMessage; }
      return;
    }
    status.textContent = verificationMessage;
    status.hidden = !verificationMessage;
    const email = $("#auth-email");
    const google = $("#google-login");
    const codeForm = $("#email-code-form");
    const codeInput = $("#auth-code");
    const codeDetails = $("#email-code-details");
    const codeSubmit = $("#verify-code");
    let submitting = false;
    const busy = value => { submitting = value; email.disabled = google.disabled = $("#email-submit").disabled = codeInput.disabled = codeSubmit.disabled = value; };
    if (verificationMessage) codeDetails.open = true;
    codeForm.onsubmit = async event => {
      event.preventDefault();
      if (submitting || !email.reportValidity()) return;
      clearSentStyle();
      const token = codeInput.value.trim();
      if (!/^\d{6,10}$/.test(token)) { status.hidden = false; status.textContent = "Enter the numeric code from your email."; return; }
      busy(true); status.hidden = false; status.textContent = "Verifying your code…";
      try {
        const result = await checked(client.auth.verifyOtp({email:email.value.trim(),token,type:"email"}));
        if (!result?.session) throw Error("No session");
        location.replace("/welcome");
      } catch (error) { status.textContent = authMessage(error); }
      finally { busy(false); }
    };
    busy(false);
    async function start(provider) {
      if (submitting) return;
      clearSentStyle();
      busy(true);
      status.hidden = false;
      status.textContent = provider ? "Opening Google…" : "Sending your sign-in link…";
      const redirectTo = location.origin + "/welcome/login";
      try {
        if (provider) await checked(client.auth.signInWithOAuth({provider:"google",options:{redirectTo}}));
        else {
          await checked(client.auth.signInWithOtp({email:email.value.trim(), options:{emailRedirectTo:redirectTo,shouldCreateUser:true}}));
          codeDetails.open = true;
          showEmailSent();
        }
      } catch (error) { status.textContent = authMessage(error); }
      finally { busy(false); }
    }
    google.onclick = () => start(true);
    $("#email-login").onsubmit = event => { event.preventDefault(); start(false); };
  }
  function renderDashboard(state) {
    const done = tiles.filter(t => state.done.includes(t.dataset.slug));
    for (const t of tiles) {
      const yes = done.includes(t);
      t.classList.toggle("done",yes);
      t.querySelector(".status").textContent = yes ? "✓ Complete" :
        state.last === t.dataset.slug ? "In progress" : "Not started";
    }
    $("#progress-count").textContent = done.length + " of " + tiles.length + " units completed";
    $("#progress-meter").value = done.length;
    const unfinished = tiles.filter(t => !done.includes(t));
    const last = unfinished.find(t => t.dataset.slug === state.last);
    const next = last || unfinished[0];
    $("#resume").href = next?.href || "/welcome/workbook/your-30-90-day-continuation-plan";
    $("#resume").textContent = next ? (last ? "Continue " : "Open ") + next.dataset.name : "Review continuation plan";
  }
  function offerImport(state) {
    const local = guest();
    const missing = tiles.map(t => t.dataset.slug).filter(slug => local.done.includes(slug) && !state.done.includes(slug));
    if (!missing.length) return;
    const box = element("div","This browser has completed units outside your account. ","import-progress");
    const save = button("Add to my account",async () => {
      save.disabled = true;
      try {
        await checked(table(progress).upsert(missing.map(lesson_slug => ({
          user_id:user.id,lesson_slug,completed:true,last_opened_at:new Date(0).toISOString()
        })),{onConflict:"user_id,lesson_slug"}));
        localStorage.removeItem(guestKey);
        location.reload();
      } catch { save.disabled = false; message.textContent = "Could not import progress. Please try again."; }
    });
    box.append(save,button("Skip",() => box.remove()));
    message.after(box);
  }
  async function track() {
    if (!dashboard && !unit) return;
    let state;
    if (!user) state = guest();
    else {
      const rows = await checked(own(progress).order("last_opened_at",{ascending:false}));
      state = {done:rows.filter(row => row.completed).map(row => row.lesson_slug),last:rows[0]?.lesson_slug};
    }
    if (dashboard) {
      renderDashboard(state);
      if (user) offerImport(state);
      return;
    }
    let done = state.done.includes(page);
    const row = {user_id:user?.id,lesson_slug:page};
    const stamp = () => new Date().toISOString();
    function sync() {
      complete.disabled = false;
      complete.textContent = done ? "Mark as not completed" : "Mark unit complete";
      complete.setAttribute("aria-pressed",String(done));
      $("#complete-status").textContent = done ? "✓ Unit complete" : "Complete this unit when you are ready.";
    }
    if (user) {
      // Opening a lesson must never reset completion on another device.
      await checked(table(progress).upsert({...row,last_opened_at:stamp()},{onConflict:"user_id,lesson_slug"}));
    } else {
      state.last = page;
      try { localStorage.setItem(guestKey,JSON.stringify(state)); } catch {}
    }
    sync();
    complete.onclick = async () => {
      complete.disabled = true;
      try {
        if (user) await checked(table(progress).upsert({...row,completed:!done,last_opened_at:stamp()},{onConflict:"user_id,lesson_slug"}));
        else {
          const local = guest();
          local.done = local.done.filter(slug => slug !== page);
          if (!done) local.done.push(page);
          localStorage.setItem(guestKey,JSON.stringify({...local,last:page}));
        }
        done = !done;
        sync();
      } catch {
        complete.disabled = false;
        $("#complete-status").textContent = "Progress was not saved. Please try again.";
      }
    };
  }
  async function loadNotes() {
    const rows = [];
    for (;;) {
      let q = own(highlights);
      const batch = await checked(q.order("created_at",{ascending:false}).order("id").range(rows.length,rows.length+199));
      rows.push(...batch);
      if (batch.length < 200) return rows;
    }
  }
  async function removeNote(id) {
    await checked(table(highlights).delete().eq("user_id",user.id).eq("id",id).select("id").single());
  }
  const lessonNames = {
    "copyright-and-disclaimer":"Copyright and Disclaimer","welcome-to-new-creation":"Welcome to NEW CREATION",
    "your-starting-point":"Your starting point","your-eleven-unit-journey":"Your eleven-unit journey",
    "unit-01-nutrition":"Nutrition","unit-02-energy":"Energy","unit-03-whole-person-awareness":"Whole-Person Awareness",
    "unit-04-choice":"Choice","unit-05-rest":"Rest","unit-06-environment":"Environment","unit-07-activity":"Activity",
    "unit-08-trust-in-god":"Trust in God","unit-09-interpersonal-relationships":"Interpersonal Relationships",
    "unit-10-outlook":"Outlook","unit-11-new-rhythms":"New Rhythms",
    "your-30-90-day-continuation-plan":"Your 30–90 day continuation plan",
    "evidence-permissions-and-scope":"Evidence, permissions and scope","congratulations":"Congratulations!"
  };
  function showNotes(rows) {
    if (!notes) return;
    notes.replaceChildren();
    const valid = rows.filter(r => Object.hasOwn(lessonNames,r.lesson_slug) && colors.includes(r.color));
    const subtitle = notesPanel?.querySelector(".notes-heading small");
    if (subtitle) subtitle.textContent = valid.length + (valid.length===1?" saved highlight":" saved highlights");
    if (!valid.length) notes.append(element("p","Select text in any lesson and choose a color. Your saved highlights will appear here."));
    for (const row of valid) {
      const path = "/welcome/workbook/" + row.lesson_slug;
      const link = element("a",lessonNames[row.lesson_slug]);
      link.href = path + "#note-" + row.id;
      if (row.lesson_slug === page) link.onclick = () => { if (notesPanel) notesPanel.open = false; };
      const card = element("article","","note-card");
      const quote = element("mark",row.passage,"ink-" + row.color);
      const p = element("p","");
      p.append(quote);
      const remove = button("Remove highlight",async () => {
        if (!confirm("Remove this highlight from your lesson and My Notes?")) return;
        remove.disabled = true;
        try {
          await removeNote(row.id);
          const index = noteRows.findIndex(r => r.id === row.id);
          if (index >= 0) noteRows.splice(index,1);
          repaintNotes();
          showNotes(noteRows);
        } catch { remove.disabled = false; remove.textContent = "Could not remove. Retry"; }
      });
      card.append(link,p,remove);
      notes.append(card);
    }
  }
  function openNotesHash() {
    if (location.hash === "#my-notes" && notesPanel) {
      notesPanel.open = true;
      notesPanel.scrollIntoView({block:"start"});
    }
  }
  openNotesHash();
  window.addEventListener("hashchange",openNotesHash);
  function annotate() {
    const root = $("main.lesson");
    if (!root) return;
    const tip = element("p","Select lesson text to highlight it.","highlight-tip");
    $(".crumb").after(tip);
    // Index only static lesson text. Form values and changing UI are excluded.
    const walker = document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    const parts = [];
    let text = "";
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.length || node.parentElement.closest("nav,button,input,textarea,select,script,style,.privacy,.complete,.controls,.lesson-nav,.highlight-tip,.workbook-status,[aria-hidden=true]")) continue;
      parts.push({node,start:text.length,end:text.length+node.length});
      text += node.data;
    }
    function getRange(a,b) {
      const first = parts.find(x => x.end > a);
      const last = parts.find(x => x.end >= b);
      if (!first || !last || a < 0 || b <= a) return;
      const range = new Range();
      range.setStart(first.node,a-first.start);
      range.setEnd(last.node,b-last.start);
      return range;
    }
    function anchor(row) {
      let a = row.start_offset;
      if (text.slice(a,row.end_offset) !== row.passage) {
        a = text.indexOf(row.passage);
        if (a < 0 || a !== text.lastIndexOf(row.passage)) return;
      }
      return getRange(a,a+row.passage.length);
    }
    function paint() {
      if (!CSS.highlights) {
        tip.textContent = "Use an updated browser to see colors in this lesson. Saved passages are also in My Notes.";
        return;
      }
      for (const color of colors) {
        const ranges = noteRows.filter(row => row.lesson_slug === page && row.color === color).map(anchor).filter(Boolean);
        CSS.highlights.set("lhl-"+color,new Highlight(...ranges));
      }
    }
    function jump() {
      if (!location.hash.startsWith("#note-")) return;
      const row = noteRows.find(r => r.lesson_slug === page && "#note-"+r.id === location.hash);
      const range = row && anchor(row);
      if (!range) { tip.textContent = "This passage could not be located in the current lesson."; return; }
      for (const d of root.querySelectorAll("details")) if (range.intersectsNode(d)) d.open = true;
      requestAnimationFrame(() => window.scrollBy(0,range.getBoundingClientRect().top-innerHeight/3));
    }
    repaintNotes = paint;
    paint();
    jump();
    window.addEventListener("hashchange",jump);
    const bar = element("div","","highlight-bar");
    bar.setAttribute("role","group");
    bar.setAttribute("aria-label","Highlight selection");
    bar.append(element("strong","Highlight selected text","picker-heading"));
    bar.hidden = true;
    document.body.append(bar);
    let chosen, sending = false;
    const feedback = element("span","","picker-feedback");
    feedback.setAttribute("role","status");
    function close() {
      chosen = null;
      bar.hidden = true;
      getSelection()?.removeAllRanges();
    }
    async function save(color) {
      if (!chosen || sending) return;
      sending = true;
      feedback.textContent = "Saving…";
      try {
        const row = await checked(table(highlights).upsert({...chosen,color,user_id:user.id,lesson_slug:page},
          {onConflict:"user_id,lesson_slug,start_offset,end_offset"}).select().single());
        const existing = noteRows.findIndex(r => r.id === row.id);
        if (existing >= 0) noteRows.splice(existing,1);
        noteRows.unshift(row);
        paint();
        showNotes(noteRows);
        close();
      } catch { feedback.textContent = "Save failed. Try again."; }
      finally { sending = false; }
    }
    for (const color of colors) {
      const label = color[0].toUpperCase()+color.slice(1);
      const b = button("",() => save(color),"swatch ink-"+color);
      b.title = label;
      b.setAttribute("aria-label",label);
      bar.append(b);
    }
    const cancel = button("×",close,"close-picker");
    cancel.setAttribute("aria-label","Close highlighter");
    bar.append(cancel,feedback);
    bar.onpointerdown = event => { if (event.target.closest("button")) event.preventDefault(); };
    document.addEventListener("keydown",e => { if (e.key === "Escape") close(); });
    function selection() {
      if (sending) return;
      const s = getSelection();
      // Retain the captured range if the OS copy menu collapses the selection.
      // The user can still use the bottom picker or dismiss it explicitly.
      if (!s || !s.rangeCount || s.isCollapsed) return;
      const range = s.getRangeAt(0);
      if (!root.contains(range.commonAncestorContainer) || document.activeElement?.matches("input,textarea")) {
        chosen = null; bar.hidden = true;
        return;
      }
      let start, end, passage = "";
      for (const {node,start:offset} of parts) {
        if (!range.intersectsNode(node)) continue;
        const a = node === range.startContainer ? range.startOffset : 0;
        const b = node === range.endContainer ? range.endOffset : node.length;
        if (a >= b) continue;
        start ??= offset+a;
        end = offset+b;
        passage += node.data.slice(a,b);
      }
      if (!passage.trim()) { chosen = null; bar.hidden = true; return; }
      chosen = {start_offset:start,end_offset:end,passage};
      feedback.textContent = "";
      bar.hidden = false;
      // Docked to the bottom by CSS, away from the native selection menu.
    }
    document.addEventListener("selectionchange",selection);

    selection();
  }
  function installGuestPrompt() {
    const root = $("main.lesson");
    if (!root) return;
    const prompt = element("aside","","guest-signin-prompt");
    prompt.setAttribute("role","region");
    prompt.setAttribute("aria-label","Sign in to use workbook tools");
    prompt.hidden = true;
    const heading = element("strong","Sign in to continue","guest-prompt-heading");
    const copy = element("p","", "guest-prompt-copy");
    copy.setAttribute("role","status");
    const actions = element("div","","guest-prompt-actions");
    const signin = element("a","Sign in / Create account","button");
    signin.href = "/welcome/login";
    let lastSelection = "";
    function dismiss() { prompt.hidden = true; }
    actions.append(signin,button("Not now",dismiss,"button secondary"));
    prompt.append(heading,copy,actions);
    document.body.append(prompt);
    function show(kind) {
      copy.textContent = kind === "highlight" ? "Sign in to highlight text and save it in My Notes." : "Sign in to fill in the workbook exercises. You can continue reading without an account.";
      prompt.hidden = false;
    }
    const fieldSelector = "input[data-answer],textarea[data-answer],select[data-answer]";
    for (const f of root.querySelectorAll(fieldSelector)) {
      if (f.matches("input,textarea")) f.readOnly = true;
      // Keep fields focusable so keyboard and assistive technology users receive the same prompt.
      f.setAttribute("aria-describedby","guest-prompt-description");
      f.addEventListener("pointerdown",e=>{e.preventDefault();show("type");});
      f.addEventListener("focus",()=>show("type"));
      f.addEventListener("keydown",e=>{if(e.key !== "Tab" && e.key !== "Escape"){e.preventDefault();show("type");}});
      f.addEventListener("beforeinput",e=>{e.preventDefault();show("type");});
      if(f.matches("select")){
        const original=f.value;
        f.addEventListener("change",()=>{f.value=original;show("type");});
      }
    }
    copy.id = "guest-prompt-description";
    document.addEventListener("selectionchange",()=>{
      const selection = getSelection();
      if (!selection || selection.isCollapsed || !selection.rangeCount) {lastSelection="";return;}
      const range = selection.getRangeAt(0);
      if (!root.contains(range.commonAncestorContainer) || document.activeElement?.matches(fieldSelector)) return;
      const selected = selection.toString().trim();
      if (selected && selected !== lastSelection) {lastSelection=selected;show("highlight");}
    });
    document.addEventListener("keydown",e=>{if(e.key==="Escape")dismiss();});
  }
  function openSection() {
    const section = document.getElementById(location.hash.slice(1));
    if (section?.matches("details")) section.open = true;
  }
  openSection();
  window.addEventListener("hashchange",openSection);
  window.addEventListener("pageshow",event => { if (event.persisted) location.reload(); });
  try { await connect(); }
  catch {
    // A temporary network or auth service error is not a sign-out.
    // Do not fall back to guest progress, guest prompts, or a new sign-in request.
    if (login) {
      const status = $("#auth-status");
      status.hidden = false;
      status.textContent = "We couldn't check your existing sign-in. Reconnect and retry; you do not need to request another email yet.";
      status.after(button("Retry connection",()=>location.reload(),"button auth-button"));
    } else {
      message.textContent = "We couldn't check your account connection. Your saved progress is unchanged.";
      message.append(" ",button("Retry connection",()=>location.reload()));
      if (dashboard) $("#progress-count").textContent = "Reconnecting to your progress";
      if (notes) notes.textContent = "Reconnect to view your saved highlights.";
    }
    return;
  }
  if (redirecting) return;
  accountMenu();
  if (dashboard && !user && client) {
    const invite = element("a","Sign in to save progress across devices");
    invite.href = "/welcome/login";
    message.append(invite);
  }
  if (login) return showLogin();
  track().catch(() => {
    message.textContent = "Could not sync your progress. Reload to try again.";
    if (dashboard) $("#progress-count").textContent = "Progress unavailable";
  });
  if (user) {
    if (notes) notes.textContent = "Loading highlights…";
    try {
      noteRows = await loadNotes();
      showNotes(noteRows);
      if (!dashboard) annotate();
    } catch {
      (notes || message).textContent = "Could not load highlights. Reload to try again.";
    }
  } else installGuestPrompt();
})();
