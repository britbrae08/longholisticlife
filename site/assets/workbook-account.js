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
  let noteRows = [];
  const guestKey = "lhl-workbook-v1:progress";
  const progress = "lhl_workbook_progress";
  const highlights = "lhl_workbook_highlights";
  const responses = "lhl_workbook_responses";
  const answerFields = [...document.querySelectorAll("main.lesson input[data-answer],main.lesson textarea[data-answer],main.lesson select[data-answer]")];
  // Never let users enter responses before their account and saved answers are loaded.
  for (const field of answerFields) field.disabled = true;
  let flushResponses = async () => true;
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
  ($(".progress-card") || (dashboard && $(".hero")) || $(".crumb") || $("main")).after(message);
  if (complete) complete.disabled = true;

  // Capture callbacks before the SDK can consume or strip parameters.
  const callbackParams = new URLSearchParams(login ? location.search : "");
  const hashParams = new URLSearchParams(login ? location.hash.slice(1) : "");
  const callbackCode = callbackParams.get("code");
  const tokenHash = callbackParams.get("token_hash");
  const callbackError = callbackParams.get("error_code") || hashParams.get("error_code") ||
    callbackParams.get("error") || hashParams.get("error") ||
    callbackParams.get("error_description") || hashParams.get("error_description");
  const hasCallback = !!(callbackCode || tokenHash || callbackError || hashParams.has("access_token"));
  let verificationMessage = "", recoveryFlow = false, tokenConsumed = false, authAction = false;
  const callbackType = callbackParams.get("type") || hashParams.get("type");
  let client, user, leaving = false, redirecting = false;
  if (login && hasCallback) history.replaceState(null,"","/welcome/login");
  function authMessage(error, action = "callback") {
    const code = String(error?.code || error?.name || error || "").toLowerCase();
    if (/over_email_send_rate_limit|email_address_not_authorized|smtp/.test(code)) return "Email delivery is currently unavailable or has reached its limit. Password sign-in still works. If you need to confirm or recover your account, use the latest email you received or contact Brittany.";
    if (/over_request_rate_limit|rate_limit|429/.test(code) || error?.status === 429) return "Too many attempts. Please wait a moment and try again.";
    if (/email_not_confirmed/.test(code)) return "Confirm your email address before signing in. If you cannot receive your confirmation email, contact Brittany.";
    if (/invalid_credentials|invalid_grant/.test(code)) return "That email or password didn't work. Check your details, use Forgot password, or continue with Google if you used that email before.";
    if (/weak_password/.test(code)) return "Choose a stronger password with at least 12 characters, including uppercase and lowercase letters, a number, and a symbol.";
    if (/same_password/.test(code)) return "Choose a different new password.";
    if (/current_password|reauthentication|reauth/.test(code)) return "For your security, enter your current password if you have one. If needed, sign in again using your current method, or use account recovery to set a new password.";
    if (/signup_disabled/.test(code)) return "New account registration is currently unavailable.";
    if (/user_already_exists|email_exists/.test(code)) return "You may already have an account with this email. Sign in with your existing password, or choose Continue with Google using the same email. Once signed in, go to My Account to set a password. You can also use Forgot password.";
    if (/expired|otp_expired|pkce|verifier|flow_state|bad_code/.test(code)) return "This confirmation or recovery link is expired, already used, or was opened in another browser. Start again in this browser.";
    if (/access_denied/.test(code)) return "The request was canceled or denied. Please try again.";
    if (action === "signin") return "Unable to sign in. Check your email and password, then try again.";
    if (action === "signup") return "Unable to create your account. If you already have an account, try signing in. Otherwise, check your connection and try again.";
    if (action === "recover") return "Unable to request account recovery right now. Try again later or contact Brittany.";
    if (action === "password") return "Unable to save your password. Check your connection and try again, or use account recovery.";
    return "We couldn't verify this link. Return to sign in or request password recovery.";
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
    let initializing = true;
    let recoveryEvent = false;
    // The SDK owns persistent sessions and refresh tokens. Do not reload the
    // page when one of our own auth requests is being handled by the UI.
    client.auth.onAuthStateChange((event,session) => {
      if (event === "PASSWORD_RECOVERY" && login && hasCallback) recoveryEvent = true;
      if (initializing || authAction || leaving || redirecting || event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED") return;
      if (session?.user?.id === user?.id) return;
      if (event === "SIGNED_OUT" || (session?.user && session.user.id !== user?.id)) {
        if (login && session) location.replace("/welcome");
        else location.reload();
      }
    });
    if (login && hasCallback) {
      if (callbackError) verificationMessage = authMessage(callbackError);
      else if (callbackCode) {
        try {
          const flowId = callbackParams.get("sb_flow_id");
          const result = await checked(client.auth.exchangeCodeForSession(callbackCode, flowId ? {flowId} : undefined));
          if (result?.session) {
            user = result.session.user;
            recoveryFlow = recoveryEvent || /recovery/i.test(result.redirectType || "") || callbackType === "recovery";
            if (!recoveryFlow) { redirecting = true; location.replace("/welcome"); return; }
          } else verificationMessage = authMessage();
        } catch (error) { verificationMessage = authMessage(error); }
      } else if (hashParams.has("access_token")) {
        verificationMessage = "This older email link is not supported. Return to sign in or request a new password recovery link.";
      }
    }
    const {data,error} = await client.auth.getSession();
    if (error) throw error;
    user = data.session?.user;
    initializing = false;
  }
  async function signOut() {
    if (!(await flushResponses()) && !confirm("Some workbook responses could not be saved. Sign out anyway?")) return;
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
    const journeyLink = element("a","My Wellness Journey");
    journeyLink.href = "/journey";
    panel.querySelector('a[href="/welcome"]')?.after(journeyLink);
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
    const redirectTo = location.origin + "/welcome/login";
    const display = (text, tone = "") => {
      status.textContent = text;
      status.hidden = !text;
      status.classList.toggle("auth-error",tone === "error");
      status.classList.toggle("auth-email-sent",tone === "email");
      if (text && tone) status.scrollIntoView({block:"nearest"});
    };
    const strongPassword = value => value.length >= 12 && /[A-Z]/.test(value) && /[a-z]/.test(value) && /[0-9]/.test(value) && /[^A-Za-z0-9\s]/.test(value);
    const strengthMessage = "Use at least 12 characters with uppercase and lowercase letters, a number, and a symbol.";
    const dashboardRedirect = () => { redirecting = true; location.replace("/welcome"); };
    for (const toggle of document.querySelectorAll("[data-password-toggle]")) {
      const input = document.getElementById(toggle.dataset.passwordToggle);
      toggle.onclick = () => {
        const visible = input.type === "password";
        input.type = visible ? "text" : "password";
        toggle.textContent = visible ? "Hide" : "Show";
        toggle.setAttribute("aria-pressed",String(visible));
      };
    }

    // Confirmation/recovery tokens are redeemed only on an explicit click.
    if (tokenHash && !tokenConsumed && !callbackError) {
      $("#auth-methods").hidden = true;
      $("#auth-account").hidden = true;
      $("#auth-title").textContent = callbackType === "recovery" ? "Reset your password" : "Confirm your email";
      $(".auth-lead").textContent = "Confirm this email request to continue.";
      display("Your email link is ready.");
      const verify = button("Confirm and continue",async () => {
        verify.disabled = true;
        authAction = true;
        try {
          const type = callbackType === "recovery" ? "recovery" : "email";
          const result = await checked(client.auth.verifyOtp({token_hash:tokenHash,type}));
          if (!result?.session) throw Error("No session");
          if (type === "recovery") {
            user = result.session.user;
            recoveryFlow = true;
            tokenConsumed = true;
            verify.remove();
            if (!panel?.querySelector(".workbook-exit")) accountMenu();
            showLogin();
          } else dashboardRedirect();
        } catch (error) {
          display(authMessage(error),"error");
          verify.remove();
          const retry = element("a","Return to sign in","button secondary auth-button");
          retry.href = "/welcome/login";
          status.after(retry);
        } finally { authAction = false; }
      },"button auth-button");
      status.after(verify);
      return;
    }
    if (user) {
      $("#auth-title").textContent = recoveryFlow ? "Reset your password" : "My Account";
      document.title = (recoveryFlow ? "Reset password" : "My Account") + " | NEW CREATION Workbook";
      for (const n of document.querySelectorAll(".auth-lead,#auth-methods,.auth-card > .auth-small,.auth-card > .auth-back")) n.hidden = true;
      $("#auth-account").hidden = false;
      $("#account-email").textContent = user.email || "";
      $("#sign-out").onclick = signOut;
      $("#password-heading").textContent = recoveryFlow ? "Choose a new password" : "Set or change your password";
      $("#current-password-wrap").hidden = recoveryFlow;
      $("#current-password").disabled = recoveryFlow;
      display(recoveryFlow ? "Your email has been verified. Choose a new password below." : verificationMessage, verificationMessage ? "error" : "");
      const form = $("#account-password-form");
      const current = $("#current-password"), password = $("#new-password"), confirm = $("#confirm-new-password");
      form.onsubmit = async event => {
        event.preventDefault();
        if (authAction) return;
        if (!strongPassword(password.value)) return display(strengthMessage,"error");
        if (password.value !== confirm.value) return display("Your passwords do not match.","error");
        const values = {password:password.value};
        if (!recoveryFlow && current.value) values.current_password = current.value;
        authAction = true;
        const fields = [...form.querySelectorAll("input,button")];
        fields.forEach(n => n.disabled = true);
        display("Saving your password…");
        try {
          await checked(client.auth.updateUser(values));
          current.value = password.value = confirm.value = "";
          recoveryFlow = false;
          $("#current-password-wrap").hidden = false;
          $("#auth-title").textContent = "My Account";
          $("#password-heading").textContent = "Set or change your password";
          document.title = "My Account | NEW CREATION Workbook";
          display("Your password has been saved. You can now use your email and password to sign in.");
        } catch (error) { display(authMessage(error,"password"),"error"); }
        finally { authAction = false; fields.forEach(n => n.disabled = false); current.disabled = recoveryFlow; }
      };
      return;
    }

    const form = $("#email-login"), email = $("#auth-email"), password = $("#auth-password"), confirm = $("#auth-confirm-password");
    const signIn = $("#mode-signin"), signUp = $("#mode-signup"), forgot = $("#forgot-password"), google = $("#google-login"), submit = $("#email-submit");
    let mode = "signin";
    function setMode(next, clear = true) {
      mode = next;
      const signup = mode === "signup", recover = mode === "recover";
      signIn.setAttribute("aria-pressed",String(mode === "signin"));
      signUp.setAttribute("aria-pressed",String(signup));
      $("#auth-title").textContent = signup ? "Create your account." : recover ? "Reset your password." : "Welcome back.";
      $(".auth-lead").textContent = signup ? "Create a free account to save your workbook journey." : recover ? "Enter your account email to request a password reset." : "Sign in with your email and password to pick up where you left off.";
      $("#password-wrap").hidden = recover;
      password.disabled = recover;
      password.required = !recover;
      password.autocomplete = signup ? "new-password" : "current-password";
      $("#confirm-password-wrap").hidden = !signup;
      confirm.disabled = !signup;
      confirm.required = signup;
      forgot.hidden = mode !== "signin";
      $("#google-section").hidden = recover;
      $("#back-to-signin").hidden = !recover;
      submit.textContent = signup ? "Create free account" : recover ? "Send reset email" : "Sign in";
      if (clear) { password.value = confirm.value = ""; display(""); }
    }
    function busy(value) {
      authAction = value;
      for (const field of $("#auth-methods").querySelectorAll("button,input")) field.disabled = value;
      if (!value) {
        password.disabled = mode === "recover";
        confirm.disabled = mode !== "signup";
      }
    }
    setMode("signin",false);
    busy(false);
    display(verificationMessage,verificationMessage ? "error" : "");
    signIn.onclick = () => setMode("signin");
    signUp.onclick = () => setMode("signup");
    forgot.onclick = () => setMode("recover");
    $("#back-to-signin").onclick = () => setMode("signin");
    form.onsubmit = async event => {
      event.preventDefault();
      if (authAction || !form.reportValidity()) return;
      const address = email.value.trim();
      if (mode === "signup" && !strongPassword(password.value)) return display(strengthMessage,"error");
      if (mode === "signup" && password.value !== confirm.value) return display("Your passwords do not match.","error");
      busy(true);
      display(mode === "signup" ? "Creating your account…" : mode === "recover" ? "Requesting password recovery…" : "Signing in…");
      try {
        if (mode === "recover") {
          await checked(client.auth.resetPasswordForEmail(address,{redirectTo}));
          display("Check your inbox for a password reset link if this email has an account and email delivery is available. Open it in this browser. If no email arrives, check spam or contact Brittany.","email");
        } else if (mode === "signup") {
          const result = await checked(client.auth.signUp({email:address,password:password.value,options:{emailRedirectTo:redirectTo}}));
          password.value = confirm.value = "";
          if (result?.session) dashboardRedirect();
          else {
            setMode("signin",false);
            display("Check your inbox to confirm your email before signing in. Open the confirmation link in this browser. If no email arrives, check spam or contact Brittany.","email");
          }
        } else {
          const result = await checked(client.auth.signInWithPassword({email:address,password:password.value}));
          if (!result?.session) throw Error("No session");
          password.value = "";
          dashboardRedirect();
        }
      } catch (error) {
        const action = mode;
        const code = String(error?.code || "").toLowerCase();
        if (action === "signup" && /user_already_exists|email_exists/.test(code)) {
          setMode("signin");
        }
        display(authMessage(error,action),"error");
      } finally { if (!redirecting) busy(false); }
    };
    google.onclick = async () => {
      if (authAction) return;
      busy(true);
      display("Opening Google…");
      try { await checked(client.auth.signInWithOAuth({provider:"google",options:{redirectTo}})); }
      catch (error) { display(authMessage(error),"error"); busy(false); }
    };
  }
  function renderDashboard(state) {
    const done = tiles.filter(t => state.done.includes(t.dataset.slug));
    for (const t of tiles) {
      const yes = done.includes(t);
      t.classList.toggle("done",yes);
      t.querySelector(".status").textContent = yes ? "✓ Complete" :
        state.last === t.dataset.slug ? "In progress" : "Not started";
    }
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
  const journey = page === "journey";
  const rewards = window.WellnessJourney;
  let completedUnits, savedAnswers;
  function updateRewards(celebrate = false) {
    if (unit && completedUnits && savedAnswers)
      rewards?.snapshot(completedUnits,savedAnswers,page,celebrate);
  }
  async function track() {
    if (journey || unit || dashboard) rewards?.start(client,user,() => flushResponses());
    if (journey) {
      if (!rewards) throw Error("Journey unavailable");
      const history = user ? await checked(own(progress).order("last_opened_at",{ascending:false})) : null;
      const state = history ? {done:history.filter(r=>r.completed).map(r=>r.lesson_slug),last:history[0]?.lesson_slug} : guest();
      // Only load keys of nonblank responses. Personal reflections stay in the workbook.
      const keys = user ? await checked(table(responses).select("lesson_slug,field_key")
        .eq("user_id",user.id).like("lesson_slug","unit-%").neq("response","")) : [];
      rewards.overview(state.done,new Map(keys.map(r=>[r.lesson_slug+":"+r.field_key,true])),state.last);
      return;
    }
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
      if (rewards) {
        rewards.snapshot(state.done,new Map(),'dashboard');
        for (const tile of tiles) {
          const slug = tile.dataset.slug;
          const wrap = element('div','','nc-unit');
          const toggle = element('button','','nc-topic-reward');
          toggle.type = 'button';
          tile.before(wrap);
          wrap.append(tile,toggle);
          function syncTile() {
            const on = state.done.includes(slug);
            toggle.setAttribute('aria-pressed',String(on));
            toggle.textContent = on ? '✓ Completed · Undo −100 XP' : 'Mark complete · +100 XP';
            toggle.setAttribute('aria-label',tile.dataset.name + ' · ' + toggle.textContent);
          }
          syncTile();
          toggle.onclick = async () => {
            if (toggle.disabled) return;
            const on = !state.done.includes(slug);
            toggle.disabled = true;
            try {
              if (user) {
                await checked(table(progress).upsert({
                  user_id:user.id,lesson_slug:slug,completed:on,last_opened_at:new Date().toISOString()
                },{onConflict:'user_id,lesson_slug'}));
              } else state = guest();
              state.done = state.done.filter(s=>s!==slug);
              if (on) state.done.push(slug);
              state.last = slug;
              if (!user) localStorage.setItem(guestKey,JSON.stringify(state));
              renderDashboard(state);
              syncTile();
              await rewards.snapshot(state.done,new Map(),'dashboard',true);
            } catch {
              message.textContent = 'Could not save unit progress. Please reload and try again.';
            } finally { toggle.disabled = false; }
          };
        }
      }
      return;
    }
    completedUnits = new Set(state.done);
    if (!user) savedAnswers = new Map();
    updateRewards();
    let done = state.done.includes(page);
    const row = {user_id:user?.id,lesson_slug:page};
    const stamp = () => new Date().toISOString();
    function sync() {
      complete.disabled = false;
      complete.textContent = done ? "Undo unit completion · −100 XP" : "Mark unit complete · +100 XP";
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
        if (user && !await flushResponses()) { complete.disabled=false; return; }
        if (user) await checked(table(progress).upsert({...row,completed:!done,last_opened_at:stamp()},{onConflict:"user_id,lesson_slug"}));
        else {
          const local = guest();
          local.done = local.done.filter(slug => slug !== page);
          if (!done) local.done.push(page);
          localStorage.setItem(guestKey,JSON.stringify({...local,last:page}));
        }
        done = !done;
        if (done) completedUnits.add(page); else completedUnits.delete(page);
        updateRewards(true);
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
      card.append(link,p);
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
    const tip = element("p","Select lesson text to highlight or unhighlight it.","highlight-tip");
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
    function anchorOffsets(row) {
      let a = row.start_offset;
      if (text.slice(a,row.end_offset) !== row.passage) {
        a = text.indexOf(row.passage);
        if (a < 0 || a !== text.lastIndexOf(row.passage)) return;
      }
      return {a,b:a+row.passage.length};
    }
    function anchor(row) {
      const offsets = anchorOffsets(row);
      return offsets && getRange(offsets.a,offsets.b);
    }
    // Only highlights intersecting the actual selected text should change.
    function clearPlan(selection) {
      const originals = [], replacements = [];
      if (!selection) return {originals,replacements};
      const {start_offset:start,end_offset:end} = selection;
      for (const row of noteRows) {
        if (row.lesson_slug !== page || !colors.includes(row.color)) continue;
        const offsets = anchorOffsets(row);
        if (!offsets || offsets.a >= end || offsets.b <= start) continue;
        const {a,b} = offsets;
        originals.push({id:row.id,start_offset:row.start_offset,end_offset:row.end_offset,passage:row.passage,color:row.color});
        // Keep any portions before and after the selection with their original color.
        for (const [left,right] of [[a,Math.min(start,b)],[Math.max(end,a),b]]) {
          if (right > left) replacements.push({start_offset:left,end_offset:right,passage:text.slice(left,right),color:row.color,created_at:row.created_at});
        }
      }
      return {originals,replacements};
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
    async function unhighlight() {
      if (!chosen || sending) return;
      const {originals,replacements} = clearPlan(chosen);
      if (!originals.length) {
        feedback.textContent = "There’s no highlight on this selection.";
        return;
      }
      sending = true;
      clearButton.disabled = true;
      feedback.textContent = "Removing highlight…";
      try {
        // The database removes affected highlights and preserves any unselected
        // portions in one transaction, scoped to this signed-in user's lesson.
        const rows = await checked(client.rpc("lhl_clear_workbook_highlight",{
          p_lesson:page,p_originals:originals,p_replacements:replacements
        }));
        const removed = new Set(originals.map(row => row.id));
        const updated = new Set(rows.map(row => row.id));
        noteRows = [...rows,...noteRows.filter(row => !removed.has(row.id) && !updated.has(row.id))]
          .sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
        paint();
        showNotes(noteRows);
        close();
      } catch {
        feedback.textContent = "Could not clear highlight. Try again or reload the lesson.";
      } finally {
        sending = false;
        clearButton.disabled = false;
      }
    }
    const clearButton = button("",unhighlight,"unhighlight-picker");
    clearButton.setAttribute("aria-label","Unhighlight selected text");
    clearButton.title = "Clear highlighting from the selected text";
    bar.append(clearButton);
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
  function installResponses() {
    if (!answerFields.length || !user) return;
    const accountId = user.id;
    const fields = new Map(answerFields.map(field => [field.dataset.answer,field]));
    const saved = new Map();
    const pending = new Map();
    let ready = false, loading = false, navigating = false;
    let debounce = 0, hideTimer = 0, inFlight = null, unloadInstalled = false;
    const status = element("div","","workbook-status response-status");
    const statusCopy = element("span","Loading saved workbook responses…");
    statusCopy.setAttribute("role","status");
    const retry = button("Retry",() => { if (ready) void flush(); else void load(); },"response-retry");
    retry.hidden = true;
    status.append(statusCopy,retry);
    message.after(status);
    const toast = element("div","","response-save-toast");
    toast.setAttribute("role","status");
    toast.setAttribute("aria-live","polite");
    toast.hidden = true;
    document.body.append(toast);
    function report(text, tone = "", showToast = false) {
      if (statusCopy.textContent !== text) statusCopy.textContent = text;
      status.classList.toggle("response-error",tone === "error");
      retry.hidden = tone !== "error";
      clearTimeout(hideTimer);
      if (showToast) {
        if (toast.textContent !== text) toast.textContent = text;
        toast.classList.toggle("response-error",tone === "error");
        toast.hidden = false;
        if (tone === "saved" || tone === "error") hideTimer = setTimeout(() => { toast.hidden = true; },tone === "saved" ? 2600 : 6500);
      } else toast.hidden = true;
    }
    function warnUnsaved(event) {
      if (!leaving && (pending.size || inFlight)) {
        event.preventDefault();
        event.returnValue = "";
      }
    }
    function updateUnload() {
      const dirty = Boolean(pending.size || inFlight);
      if (dirty && !unloadInstalled) {
        window.addEventListener("beforeunload",warnUnsaved);
        unloadInstalled = true;
      } else if (!dirty && unloadInstalled) {
        window.removeEventListener("beforeunload",warnUnsaved);
        unloadInstalled = false;
      }
    }
    async function load() {
      if (loading || ready) return;
      loading = true;
      report("Loading saved workbook responses…");
      try {
        const rows = await checked(table(responses).select("field_key,response").eq("user_id",accountId).eq("lesson_slug",page));
        for (const row of rows) {
          const field = fields.get(row.field_key);
          if (field && typeof row.response === "string") field.value = row.response;
        }
        for (const [key,field] of fields) {
          saved.set(key,field.value);
          field.disabled = false;
          // Match the database limit without truncating ordinary responses.
          if (field.matches("input,textarea")) field.maxLength = 100000;
        }
        ready = true;
        savedAnswers = new Map([...saved].map(([k,v])=>[page+":"+k,v]));
        updateRewards();
        report("Responses save automatically to your account. Only enter information you’re comfortable storing online.");
      } catch {
        report("Could not load saved responses. Retry before entering new answers.","error");
      } finally { loading = false; }
    }
    async function flush() {
      clearTimeout(debounce);
      if (inFlight) {
        const ok = await inFlight;
        return ok && pending.size ? flush() : ok;
      }
      if (!pending.size) return true;
      // Serialize writes and send only changed fields, so another device's other
      // answers are never overwritten by a stale full-page snapshot.
      const batch = [...pending.entries()];
      report("Saving responses…","",true);
      inFlight = Promise.resolve().then(async () => {
        try {
          await checked(table(responses).upsert(batch.map(([field_key,response]) => ({
            user_id:accountId,lesson_slug:page,field_key,response,updated_at:new Date().toISOString()
          })),{onConflict:"user_id,lesson_slug,field_key"}));
          for (const [key,value] of batch) {
            saved.set(key,value);
            savedAnswers.set(page+":"+key,value);
            if (pending.get(key) === value) pending.delete(key);
          }
          updateRewards(true);
          return true;
        } catch {
          report("Responses not saved. Check your connection and retry before leaving.","error",true);
          return false;
        }
      });
      updateUnload();
      const ok = await inFlight;
      inFlight = null;
      updateUnload();
      if (ok && pending.size) return flush();
      if (ok) report("Responses saved to your account.","saved",true);
      return ok;
    }
    flushResponses = flush;
    function queue(field, immediate = false) {
      if (!ready) return;
      const key = field.dataset.answer, value = field.value;
      if (pending.get(key) === value) {
        if (immediate) void flush();
        return;
      }
      if (!pending.has(key) && saved.get(key) === value) return;
      pending.set(key,value);
      updateUnload();
      report("Saving responses…","",true);
      clearTimeout(debounce);
      if (immediate) void flush();
      else debounce = setTimeout(() => void flush(),400);
    }
    for (const field of answerFields) {
      field.addEventListener("input",() => queue(field,field.matches("select")));
      field.addEventListener("change",() => queue(field,true));
    }
    // Save before following a workbook link; if a network error prevents the
    // write, keep the current page and the user's unsaved text intact.
    document.addEventListener("click",async event => {
      if (!pending.size && !inFlight) return;
      const link = event.target.closest?.("a[href]");
      if (!link || event.defaultPrevented || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.altKey || event.shiftKey ||
          (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const destination = new URL(link.href,location.href);
      if (!["http:","https:"].includes(destination.protocol)) return;
      if (destination.origin === location.origin && destination.pathname === location.pathname && destination.search === location.search) return;
      event.preventDefault();
      if (navigating) return;
      navigating = true;
      if (await flush()) location.assign(destination.href);
      else {
        navigating = false;
        status.scrollIntoView({block:"nearest"});
        retry.focus({preventScroll:true});
      }
    },true);
    document.addEventListener("visibilitychange",() => { if (document.hidden && pending.size) void flush(); });
    window.addEventListener("online",() => { if (pending.size) void flush(); });
    void load();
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
      copy.textContent = kind === "highlight" ? "Sign in to highlight text and save it in My Notes." : "Sign in to fill in the workbook exercises and save your responses. You can continue reading without an account.";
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
      status.textContent = "We couldn't check your existing sign-in. Reconnect and retry; your saved progress is unchanged.";
      status.after(button("Retry connection",()=>location.reload(),"button auth-button"));
    } else {
      message.textContent = "We couldn't check your account connection. Your saved progress is unchanged.";
      message.append(" ",button("Retry connection",()=>location.reload()));
      if (page==="journey") $("#well-status").textContent = "Please reconnect and reload to see your journey.";
      if (notes) notes.textContent = "Reconnect to view your saved highlights.";
    }
    return;
  }
  if (redirecting) return;
  accountMenu();
  if (dashboard && !user && client) {
    const invite = element("a","Sign in to save responses and progress across devices");
    invite.href = "/welcome/login";
    message.append(invite);
  }
  if (login) return showLogin();
  track().catch(() => {
    if (journey) {
      $("#well-status").textContent = "Could not load your journey. Refresh to try again.";
      $("#nc-rewards").hidden = true;
    }
    message.textContent = "Could not sync your progress. Reload to try again.";
  });
  if (user) {
    installResponses();
    if (notes) notes.textContent = "Loading highlights…";
    try {
      noteRows = await loadNotes();
      showNotes(noteRows);
      if (!dashboard) annotate();
    } catch {
      (notes || message).textContent = "Could not load highlights. Reload to try again.";
    }
  } else {
    for (const field of answerFields) field.disabled = false;
    installGuestPrompt();
  }
})();
