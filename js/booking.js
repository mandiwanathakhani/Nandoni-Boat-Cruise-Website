import { CONFIG } from "./config.js";
import { loadAvailability, loadBlockedDays, submitBooking, startPayment, money, isConfigured } from "./api.js";

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const STEPS = ["Type", "Experience", "Date & time", "Your details", "Review", "Confirmed"];
const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

export function initBooking({ rows: experiences, live }) {
  const body = $("#wizardBody"), sum = $("#wizardSum"), stepsEl = $("#steps"), notice = $("#bookNotice");
  let step = 0, busy = false, error = "", result = null;
  let st = { category: null, exp: null, day: null, slot: null, duration: null, participants: 2, name: "", email: "", phone: "", notes: "" };
  let slots = null, slotsErr = "", blocked = new Set();

  const wa = false; // bookings are made on the site (no WhatsApp step)
  if (!live || !isConfigured()) {
    notice.hidden = false; notice.classList.add("bad");
    notice.innerHTML = "<b>Online booking is temporarily unavailable.</b> Please try again in a little while, or call us on " + CONFIG.PHONE_DISPLAY + ".";
  }
  { const q = new URLSearchParams(location.search);
    if (q.get("paid")) { notice.hidden = false; notice.classList.remove("bad"); notice.innerHTML = "<b>Thank you!</b> Your payment is being confirmed. You will receive a confirmation email shortly. Reference: <b>" + esc(q.get("paid")) + "</b>"; }
    else if (q.get("cancelled")) { notice.hidden = false; notice.classList.add("bad"); notice.innerHTML = "<b>Payment was cancelled.</b> Your booking request is saved. Please contact us on " + esc(CONFIG.PHONE_DISPLAY) + " to complete it. Reference: <b>" + esc(q.get("cancelled")) + "</b>"; } }
  const waUrl = () => {
    const lines = ["Hi Nandoni Boat Cruise, I'd like to make a booking:", "",
      `*Type:* ${{ jetski: "Jet ski", quad: "Quad bike", cruise: "Boat cruise" }[st.category] || ""}`,
      `*Experience:* ${st.exp.name}`, `*Date:* ${fmtDay(st.day)}`, `*Time:* ${st.slot}`,
      `*Duration:* ${st.duration} minutes`, `*Guests:* ${st.participants}`, `*Total:* ${money(total(), st.exp.currency)}`, "",
      `*First name:* ${st.first}`, `*Surname:* ${st.last}`, `*Phone:* ${st.phone}`, ];
    if (st.email) lines.push(`*Email:* ${st.email}`);
    if (st.notes) lines.push(`*Notes:* ${st.notes}`);
    return `https://wa.me/${CONFIG.WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
  };

  const total = () => (st.exp && st.duration ? +st.exp.durations.find((d) => +d.minutes === st.duration)?.price * st.participants : 0);
  const fmtDay = (d) => d ? new Date(d + "T12:00").toLocaleDateString("en-ZA", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "—";

  function renderSteps() {
    stepsEl.innerHTML = STEPS.map((s, i) => `<li class="${i === step ? "on" : ""} ${i < step ? "done" : ""}" ${i === step ? 'aria-current="step"' : ""}><b>${i < step ? "✓" : i + 1}</b>${s}</li>`).join("");
  }
  function renderSum() {
    const t = total();
    sum.innerHTML = `<h4>Your booking</h4><dl>
      <div><dt>Type</dt><dd>${st.category ? ({ jetski: "Jet ski", quad: "Quad bike", cruise: "Boat cruise" }[st.category]) : "—"}</dd></div>
      <div><dt>Experience</dt><dd>${esc(st.exp?.name || "—")}</dd></div>
      <div><dt>Date</dt><dd>${fmtDay(st.day)}</dd></div>
      <div><dt>Time</dt><dd>${esc(st.slot || "—")}</dd></div>
      <div><dt>Duration</dt><dd>${st.duration ? st.duration + " min" : "—"}</dd></div>
      <div><dt>Guests</dt><dd>${st.exp ? st.participants : "—"}</dd></div></dl>
      <div class="total"><small>Total</small><span>${t ? money(t, st.exp.currency) : "—"}</span></div>`;
  }
  const nav = (back, next, nextLabel = "Continue", ok = true) => `<div class="actions">${back ? `<button class="btn btn--line" data-back>← Back</button>` : "<span></span>"}${next ? `<button class="btn btn--dark" data-next ${ok && !busy ? "" : "disabled"}>${nextLabel}</button>` : ""}</div>`;
  const errHtml = () => (error ? `<div class="msg" role="alert">${esc(error)}</div>` : "");

  function render() {
    renderSteps(); renderSum(); error = error;
    const views = [vType, vExp, vWhen, vDetails, vReview, vDone];
    const dl = body.querySelector(".dates")?.scrollLeft || 0;
    body.innerHTML = views[step]();
    const dn = body.querySelector(".dates"); if (dn) { dn.scrollLeft = dl; if (!dl) { const on = dn.querySelector(".on"); if (on) dn.scrollLeft = on.offsetLeft - dn.clientWidth / 2 + on.offsetWidth / 2; } }
    bind[step]?.();
    body.querySelector("[data-back]")?.addEventListener("click", () => go(step - 1));
  }
  const go = (n) => { step = n; error = ""; render(); if (n > 0) $("#steps").scrollIntoView({ behavior: "smooth", block: "start" }); };

  /* 1 */
  const vType = () => `<h3>What kind of adventure?</h3><div class="choice">
    <button class="opt ${st.category === "jetski" ? "on" : ""}" data-cat="jetski"><b>Jet ski adventure</b><small>Speed, spray and open water</small></button>
    <button class="opt ${st.category === "quad" ? "on" : ""}" data-cat="quad"><b>Quad bike ride</b><small>Trails, dust and big views</small></button>
    <button class="opt ${st.category === "cruise" ? "on" : ""}" data-cat="cruise"><b>Boat cruise</b><small>Slow, scenic and luxurious</small></button></div>${nav(false, true, "Continue", !!st.category)}`;
  /* 2 */
  const vExp = () => `<h3>Choose your experience</h3><div class="choice">${experiences.filter((e) => e.category === st.category).map((e) =>
    `<button class="opt ${st.exp?.id === e.id ? "on" : ""}" data-exp="${esc(e.id)}"><b>${esc(e.name)}</b><small>${esc(e.tagline || "")}</small><small>From ${money(Math.min(...e.durations.map((d) => +d.price)), e.currency)} / person</small></button>`).join("")}</div>${nav(true, true, "Continue", !!st.exp)}`;
  /* 3 */
  const vWhen = () => {
    const e = st.exp, days = Array.from({ length: 28 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; });
    const dayBtns = days.map((d) => { const k = iso(d), off = blocked.has(k); return `<button class="opt ${st.day === k ? "on" : ""}" data-day="${k}" ${off ? "disabled" : ""} aria-label="${fmtDay(k)}${off ? " unavailable" : ""}"><small>${d.toLocaleDateString("en-ZA", { weekday: "short" })}</small><b>${d.getDate()}</b><small>${d.toLocaleDateString("en-ZA", { month: "short" })}</small></button>`; }).join("");
    let slotHtml = "";
    if (!st.day) slotHtml = `<p class="note">Select a date to see available times.</p>`;
    else if (slots === "loading") slotHtml = `<p><span class="spin"></span> Checking live availability…</p>`;
    else if (slotsErr) slotHtml = `<div class="msg">${esc(slotsErr)}</div>`;
    else slotHtml = `<div class="slots" role="group" aria-label="Time slots">${slots.map((s) => { const full = s.remaining < st.participants; return `<button class="opt ${st.slot === s.slot_time ? "on" : ""}" data-slot="${esc(s.slot_time)}" ${full ? "disabled" : ""}><b>${esc(s.slot_time)}</b><small>${s.remaining <= 0 ? "Full" : s.remaining < st.participants ? `${s.remaining} left` : s.remaining <= 4 ? `${s.remaining} left` : "Available"}</small></button>`; }).join("")}</div>`;
    const ok = st.day && st.slot && st.duration && st.participants >= 1;
    return `<h3>When are you coming?</h3>
      <span class="lab">Date</span><div class="dates">${dayBtns}</div>
      <label class="field" style="max-width:15rem;margin-top:.4rem">Or pick another date<input type="date" id="otherDate" min="${iso(new Date())}" value="${st.day || ""}"></label>
      <span class="lab">Time</span>${slotHtml}
      <div class="row"><div><span class="lab" style="margin-top:0">Guests (max ${e.max_per_booking})</span><div class="stepper"><button data-p="-1" aria-label="Fewer guests">−</button><output aria-live="polite">${st.participants}</output><button data-p="1" aria-label="More guests">+</button></div></div>
      <div><span class="lab" style="margin-top:0">Duration</span><div class="choice" style="grid-template-columns:repeat(auto-fit,minmax(8rem,1fr))">${e.durations.map((d) => `<button class="opt ${st.duration === +d.minutes ? "on" : ""}" data-dur="${+d.minutes}"><b>${+d.minutes} min</b><small>${money(+d.price, e.currency)} / person</small></button>`).join("")}</div></div></div>
      ${errHtml()}${nav(true, true, "Continue", ok)}`;
  };
  /* 4 */
  const vDetails = () => `<h3>Your details</h3><form id="detForm" novalidate>
    <div class="row"><label class="field">First name<input name="first" autocomplete="given-name" required minlength="2" maxlength="40" value="${esc(st.first||"")}"><span class="err" data-e="first"></span></label>
    <label class="field">Surname<input name="last" autocomplete="family-name" required minlength="2" maxlength="40" value="${esc(st.last||"")}"><span class="err" data-e="last"></span></label></div>
    <div class="row"><label class="field">Contact number<input name="phone" type="tel" autocomplete="tel" required inputmode="tel" maxlength="20" placeholder="+27 82 000 0000" value="${esc(st.phone)}"><span class="err" data-e="phone"></span></label>
    <label class="field">Email${wa ? " (optional)" : ""}<input name="email" type="email" autocomplete="email" maxlength="120" value="${esc(st.email)}"><span class="err" data-e="email"></span></label></div>
    <label class="field" style="margin-top:1rem">Notes (optional)<textarea name="notes" rows="3" maxlength="500">${esc(st.notes)}</textarea></label>
    ${nav(true, true, "Review booking")}</form>`;
  /* 5 */
  const vReview = () => `<h3>Review &amp; confirm</h3><dl class="review-list">
    <div><dt>Experience</dt><dd>${esc(st.exp.name)}</dd></div><div><dt>When</dt><dd>${fmtDay(st.day)} · ${esc(st.slot)}</dd></div>
    <div><dt>Duration</dt><dd>${st.duration} minutes</dd></div><div><dt>Guests</dt><dd>${st.participants}</dd></div>
    <div><dt>Name</dt><dd>${esc(st.first)} ${esc(st.last)}</dd></div><div><dt>Contact</dt><dd>${esc(st.phone)}${st.email?"<br>"+esc(st.email):""}</dd></div>
    ${st.notes ? `<div><dt>Notes</dt><dd>${esc(st.notes)}</dd></div>` : ""}
    <div><dt>Total</dt><dd style="font-size:1.3rem">${money(total(), st.exp.currency)}</dd></div></dl>
    <p class="note" style="margin-top:0">${wa ? "Check everything above. Only when you tap Send on WhatsApp will WhatsApp open, with all these details ready to send to us." : "Submitting sends a reservation request."} It is only confirmed when you see a reference number below, and our team still needs to approve it. Payment is arranged after approval.</p>
    ${errHtml()}<div class="actions"><button class="btn btn--line" data-back>← Back</button><button class="btn btn--primary" data-submit ${busy ? "disabled" : ""}>${busy ? '<span class="spin"></span> Submitting…' : wa ? "Send on WhatsApp" : "Submit reservation"}</button></div>
`;
  /* 6 */
  const vDone = () => result.wa ? `<div class="confirm"><span class="badge">Almost done</span><p class="note" style="margin-top:1rem">WhatsApp should have opened with your booking details ready. Tap <b>Send</b> there so we receive it. We will reply to confirm.</p><p>${esc(st.exp.name)} · ${fmtDay(st.day)} at ${esc(st.slot)}<br><b>${money(total(), st.exp.currency)}</b> · ${st.participants} guest${st.participants > 1 ? "s" : ""}</p><div class="actions" style="justify-content:center"><a class="btn btn--primary" href="${esc(result.url)}" target="_blank" rel="noopener">Open WhatsApp again</a><button class="btn btn--line" data-new>Make another booking</button></div></div>` : `<div class="confirm"><span class="badge">Status: Pending approval</span><p class="note" style="margin-top:1rem">Your request is saved. We'll email ${esc(st.email)} once it's approved.</p>
    <div class="ref">${esc(result.reference)}</div><p>${esc(st.exp.name)} · ${fmtDay(st.day)} at ${esc(st.slot)}<br><b>${money(result.total_price, result.currency)}</b> · ${st.participants} guest${st.participants > 1 ? "s" : ""}</p>
    <div class="actions" style="justify-content:center">${CONFIG.PAYMENTS_ENABLED ? `<button class="btn btn--primary" data-pay>Pay online</button>` : ""}<button class="btn btn--line" data-new>Make another booking</button></div><p class="note" style="margin-top:1rem;text-align:center">Your booking request has been received. Keep your reference above. We will contact you on the number or email you gave to confirm your booking${CONFIG.PAYMENTS_ENABLED ? "" : " and arrange payment"}.</p><div id="payMsg"></div></div>`;

  async function loadSlots() {
    if (!st.day || !st.exp) return;
    slots = "loading"; slotsErr = ""; render();
    if (wa) { slots = ["08:00","09:00","10:00","11:00","12:00","13:00","14:00","15:00","16:00"].map((t) => ({ slot_time: t, remaining: 99 })); if (!slots.find((x) => x.slot_time === st.slot)) st.slot = null; render(); return; }
    try { slots = await loadAvailability(st.exp.id, st.day); if (!slots.length) slotsErr = "No times are available for this date."; if (slots.every((s) => s.remaining <= 0)) slotsErr = "This date is fully booked or unavailable. Please pick another."; }
    catch (e) { slots = []; slotsErr = live ? e.message : "Live availability can't be checked because the booking backend isn't connected."; }
    if (!slots.find((s) => s.slot_time === st.slot && s.remaining >= st.participants)) st.slot = null;
    render();
  }

  const bind = {
    0: () => { body.querySelectorAll("[data-cat]").forEach((b) => b.onclick = () => { if (st.category !== b.dataset.cat) { st.category = b.dataset.cat; st.exp = null; st.slot = null; } render(); }); body.querySelector("[data-next]").onclick = () => go(1); },
    1: () => { body.querySelectorAll("[data-exp]").forEach((b) => b.onclick = () => selectExp(b.dataset.exp)); body.querySelector("[data-next]").onclick = () => go(2); },
    2: () => {
      body.querySelectorAll("[data-day]").forEach((b) => b.onclick = () => { st.day = b.dataset.day; st.slot = null; loadSlots(); });
      body.querySelector("#otherDate").oninput = body.querySelector("#otherDate").onchange = (e) => { const v = e.target.value; if (v && v >= iso(new Date())) { if (blocked.has(v)) { slotsErr = "That date is unavailable."; st.day = v; slots = []; render(); } else { st.day = v; st.slot = null; loadSlots(); } } };
      body.querySelectorAll("[data-slot]").forEach((b) => b.onclick = () => { st.slot = b.dataset.slot; render(); });
      body.querySelectorAll("[data-dur]").forEach((b) => b.onclick = () => { st.duration = +b.dataset.dur; render(); });
      body.querySelectorAll("[data-p]").forEach((b) => b.onclick = () => { st.participants = Math.min(st.exp.max_per_booking, Math.max(1, st.participants + +b.dataset.p)); if (st.slot && Array.isArray(slots) && (slots.find((s) => s.slot_time === st.slot)?.remaining ?? 0) < st.participants) st.slot = null; render(); });
      body.querySelector("[data-next]").onclick = () => go(3);
    },
    3: () => {
      const f = $("#detForm");
      f.onsubmit = (ev) => {
        ev.preventDefault(); const d = Object.fromEntries(new FormData(f)); const er = {};
        if (d.first.trim().length < 2) er.first = "Enter your first name.";
        if (d.last.trim().length < 2) er.last = "Enter your surname.";
        if (!/^[0-9 +()\-]{7,20}$/.test(d.phone.trim())) er.phone = "Enter a valid number (digits, +, spaces).";
        if (!wa && !d.email.trim()) er.email = "Please enter your email address.";
        else if (d.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email.trim())) er.email = "Enter a valid email address.";
        f.querySelectorAll("[data-e]").forEach((s) => (s.textContent = er[s.dataset.e] || ""));
        Object.assign(st, { first: d.first.trim(), last: d.last.trim(), name: (d.first.trim()+" "+d.last.trim()), phone: d.phone.trim(), email: d.email.trim(), notes: d.notes.trim() });
        if (!Object.keys(er).length) go(4); else f.querySelector(`[name=${Object.keys(er)[0]}]`).focus();
      };
      f.querySelector("[data-next]").type = "submit"; f.querySelector("[data-next]").onclick = null;
    },
    4: () => {
      body.querySelector("[data-submit]").onclick = async () => {
        if (wa) { const url = waUrl(); result = { wa: true, url }; window.open(url, "_blank", "noopener") || (location.href = url); go(5); return; }
        busy = true; error = ""; render();
        try { result = await submitBooking({ experienceId: st.exp.id, day: st.day, slot: st.slot, duration: st.duration, participants: st.participants, name: st.name, email: st.email, phone: st.phone, notes: st.notes }); busy = false; go(5); }
        catch (e) { busy = false; error = e.message; render(); }
      };
    },
    5: () => {
      body.querySelector("[data-new]").onclick = () => { st = { ...st, slot: null, day: null, exp: null, category: null, duration: null, notes: "" }; result = null; go(0); };
      body.querySelector("[data-pay]")?.addEventListener("click", async (ev) => {
        const m = $("#payMsg"); ev.target.disabled = true;
        try { location.href = await startPayment(result.reference); } catch (e) { ev.target.disabled = false; m.innerHTML = `<div class="msg">${esc(e.message)} Our team will contact you to arrange payment.</div>`; }
      });
    },
  };

  async function selectExp(id) {
    st.exp = experiences.find((e) => String(e.id) === String(id)); st.duration = st.exp.durations[0] ? +st.exp.durations[0].minutes : null;
    st.participants = Math.min(st.participants, st.exp.max_per_booking); st.slot = null; st.day = null; slots = null;
    blocked = live ? await loadBlockedDays(st.exp.id) : new Set(); render();
  }

  document.addEventListener("nbc:book", async (e) => {
    const { category, experienceId, day } = e.detail || {};
    st.category = category || st.category;
    if (experienceId) { await selectExp(experienceId); step = 2; }
    else { if (st.exp && st.exp.category !== st.category) st.exp = null; step = 1; if (st.category) { /* skip type step */ } else step = 0; }
    if (day && st.exp) { st.day = day; loadSlots(); }
    error = ""; render(); $("#steps").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  render();
}
