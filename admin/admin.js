import { CONFIG } from "../js/config.js";
import { getClient, isConfigured } from "../js/api.js";
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const view = $("#view"), login = $("#login"), app = $("#app"), dlg = $("#dlg");
let db, tab = "overview";

if (!isConfigured()) { login.hidden = false; login.innerHTML = "<h1>Not connected</h1><p>Set SUPABASE_URL and SUPABASE_ANON_KEY in js/config.js and run supabase/schema.sql. Admin login needs the real backend.</p>"; }
else boot();

async function boot() {
  db = await getClient();
  const { data: { session } } = await db.auth.getSession();
  if (session) await enter(); else login.hidden = false;
  login.onsubmit = async (e) => {
    e.preventDefault(); const f = new FormData(login); $("#loginMsg").textContent = "";
    const { error } = await db.auth.signInWithPassword({ email: f.get("email"), password: f.get("password") });
    if (error) { $("#loginMsg").className = "msg"; $("#loginMsg").textContent = "Sign-in failed."; return; }
    await enter();
  };
  $("#out").onclick = async () => { await db.auth.signOut(); location.reload(); };
  $("#tabs").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; tab = b.dataset.t; document.querySelectorAll("#tabs button").forEach((x) => x.classList.toggle("on", x === b)); render(); };
}
async function enter() {
  const { data: { user } } = await db.auth.getUser();
  const { data } = await db.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!data) { await db.auth.signOut(); login.hidden = false; $("#loginMsg").className = "msg"; $("#loginMsg").textContent = "This account is not an administrator."; return; }
  login.hidden = true; app.hidden = false; render();
}
const flash = (m, ok) => { const d = document.createElement("div"); d.className = "msg" + (ok ? " ok" : ""); d.textContent = m; view.prepend(d); setTimeout(() => d.remove(), 4000); };
const money = (n, c = "ZAR") => new Intl.NumberFormat(CONFIG.CURRENCY_LOCALE, { style: "currency", currency: c, maximumFractionDigits: 0 }).format(n);

async function render() { view.innerHTML = "<p>Loading…</p>"; await ({ overview, bookings, availability, experiences })[tab](); }

async function overview() {
  const { data: s, error } = await db.rpc("admin_stats"); if (error) return (view.innerHTML = `<div class="msg">${esc(error.message)}</div>`);
  const max = Math.max(1, ...s.by_day.map((d) => d.bookings));
  view.innerHTML = `<div class="grid"><div class="stat"><b>${s.total}</b><span>All bookings</span></div><div class="stat"><b>${s.pending}</b><span>Pending</span></div><div class="stat"><b>${s.approved}</b><span>Approved</span></div><div class="stat"><b>${s.rejected}</b><span>Rejected</span></div><div class="stat"><b>${money(s.revenue)}</b><span>Approved value</span></div><div class="stat"><b>${s.participants}</b><span>Approved guests</span></div></div>
  <div class="panel"><h2>Bookings per day (14 days)</h2><div class="bars" style="margin-top:1.8rem">${s.by_day.map((d) => `<i style="height:${(d.bookings / max) * 100}%" title="${esc(d.day)}"><span>${d.bookings}</span></i>`).join("") || "<p>No data yet.</p>"}</div></div>
  <div class="panel"><h2>By experience</h2><table><tr><th>Experience</th><th>Bookings</th></tr>${s.by_experience.map((x) => `<tr><td>${esc(x.name)}</td><td>${x.bookings}</td></tr>`).join("")}</table></div>`;
}

async function bookings() {
  const { data, error } = await db.from("bookings").select("*, experiences(name)").order("created_at", { ascending: false }).limit(500);
  if (error) return (view.innerHTML = `<div class="msg">${esc(error.message)}</div>`);
  view.innerHTML = `<div class="panel"><div class="row"><label>Status<select id="fs"><option value="">All</option><option>pending</option><option>approved</option><option>rejected</option><option>cancelled</option></select></label><label>Search<input id="fq" placeholder="name, email, reference"></label></div><table><thead><tr><th>Ref</th><th>Guest</th><th>Experience</th><th>When</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody id="tb"></tbody></table></div>`;
  const draw = () => {
    const s = $("#fs").value, q = $("#fq").value.toLowerCase();
    $("#tb").innerHTML = data.filter((b) => (!s || b.status === s) && (!q || [b.customer_name, b.customer_email, b.reference].join(" ").toLowerCase().includes(q))).map((b) =>
      `<tr><td>${esc(b.reference)}</td><td><a href="#" data-d="${b.id}">${esc(b.customer_name)}</a></td><td>${esc(b.experiences?.name)}<br>${b.participants} guests · ${b.duration_minutes}m</td><td>${esc(b.day)} ${esc(b.slot_time)}</td><td>${money(b.total_price, b.currency)}</td><td><span class="tag ${b.status}">${b.status}</span></td>
      <td>${b.status === "pending" ? `<button class="btn ok" data-a="approved" data-id="${b.id}">Approve</button> <button class="btn no" data-a="rejected" data-id="${b.id}">Reject</button>` : `<button class="btn ghost" data-a="cancelled" data-id="${b.id}" ${b.status === "cancelled" ? "hidden" : ""}>Cancel</button>`}</td></tr>`).join("") || `<tr><td colspan="7">No bookings.</td></tr>`;
  };
  $("#fs").onchange = draw; $("#fq").oninput = draw; draw();
  $("#tb").onclick = async (e) => {
    const d = e.target.closest("[data-d]"); if (d) { e.preventDefault(); const b = data.find((x) => x.id === d.dataset.d);
      dlg.innerHTML = `<h2>${esc(b.reference)}</h2><p><b>${esc(b.customer_name)}</b><br>${esc(b.customer_email)}<br>${esc(b.customer_phone)}</p><p>${esc(b.experiences?.name)} · ${esc(b.day)} ${esc(b.slot_time)}<br>${b.participants} guests · ${b.duration_minutes} min · ${money(b.total_price, b.currency)}<br>Payment: ${esc(b.payment_status)}</p><p>${esc(b.notes) || "<i>No notes</i>"}</p><p>Created ${new Date(b.created_at).toLocaleString()}</p><form method="dialog"><button class="btn">Close</button></form>`; dlg.showModal(); return; }
    const a = e.target.closest("[data-a]"); if (!a) return; if (!confirm(`Mark booking as ${a.dataset.a}?`)) return;
    const { error } = await db.from("bookings").update({ status: a.dataset.a }).eq("id", a.dataset.id);
    error ? flash(error.message) : (await bookings(), flash("Updated", true));
  };
}

async function availability() {
  const [{ data: ex }, { data: bl }] = await Promise.all([db.from("experiences").select("id,name,slot_times").order("sort_order"), db.from("blocked_dates").select("*, experiences(name)").order("day")]);
  view.innerHTML = `<div class="panel"><h2>Block a date or time slot</h2><form id="bf" class="row" style="margin-top:1rem"><label>Experience<select name="exp"><option value="">All experiences</option>${ex.map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join("")}</select></label><label>Date<input type="date" name="day" required></label><label>Time slot<input name="slot" placeholder="blank = whole day, or 09:00"></label><label>Reason<input name="reason"></label><button class="btn" style="align-self:end">Block</button></form></div>
  <div class="panel"><table><tr><th>Date</th><th>Experience</th><th>Slot</th><th>Reason</th><th></th></tr>${bl.map((b) => `<tr><td>${esc(b.day)}</td><td>${esc(b.experiences?.name || "All")}</td><td>${esc(b.slot_time || "Whole day")}</td><td>${esc(b.reason)}</td><td><button class="btn ghost" data-rm="${b.id}">Remove</button></td></tr>`).join("") || "<tr><td colspan=5>Nothing blocked.</td></tr>"}</table></div>
  <p>Capacity per time slot and the daily slot times are edited under “Experiences & prices”.</p>`;
  $("#bf").onsubmit = async (e) => { e.preventDefault(); const f = new FormData(e.target);
    const { error } = await db.from("blocked_dates").insert({ experience_id: f.get("exp") || null, day: f.get("day"), slot_time: f.get("slot").trim() || null, reason: f.get("reason") });
    error ? flash(error.message) : availability(); };
  view.onclick = async (e) => { const r = e.target.closest("[data-rm]"); if (!r) return; await db.from("blocked_dates").delete().eq("id", r.dataset.rm); availability(); };
}

async function experiences() {
  const { data } = await db.from("experiences").select("*").order("sort_order");
  view.innerHTML = `<div class="panel"><button class="btn" id="add">+ Add experience</button></div>` + data.map((e) => card(e)).join("");
  $("#add").onclick = async () => { const { error } = await db.from("experiences").insert({ category: "jetski", slug: "new-" + Date.now().toString(36), name: "New experience", durations: [{ minutes: 60, price: 1000 }], slot_times: ["09:00"], active: false, sort_order: 99 }); error ? flash(error.message) : experiences(); };
  view.onclick = async (e) => {
    const b = e.target.closest("[data-save],[data-del]"); if (!b) return; const id = (b.dataset.save || b.dataset.del);
    if (b.dataset.del) { if (!confirm("Delete this experience? Bookings referencing it will block deletion — deactivate instead if so.")) return; const { error } = await db.from("experiences").delete().eq("id", id); return error ? flash("Cannot delete (it has bookings). Untick Active instead.") : experiences(); }
    const f = view.querySelector(`form[data-id="${id}"]`), v = Object.fromEntries(new FormData(f));
    let durations; try { durations = v.durations.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const [m, p] = l.split(/[,:=\s]+/).map(Number); if (!(m > 0) || !(p >= 0)) throw 0; return { minutes: m, price: p }; }); if (!durations.length) throw 0; } catch { return flash("Durations: one per line as 'minutes, price' e.g. 60, 1100"); }
    const slots = v.slots.split(",").map((s) => s.trim()).filter((s) => /^\d{2}:\d{2}$/.test(s));
    if (!slots.length) return flash("Slot times must look like 09:00, 11:30");
    const { error } = await db.from("experiences").update({ name: v.name, tagline: v.tagline, description: v.description, category: v.category, durations, slot_times: slots, capacity_per_slot: +v.cap, max_per_booking: +v.max, min_age: +v.age, active: !!v.active }).eq("id", id);
    error ? flash(error.message) : flash("Saved", true);
  };
}
const card = (e) => `<form class="panel" data-id="${e.id}" onsubmit="return false"><div class="row"><label>Name<input name="name" value="${esc(e.name)}"></label><label>Tagline<input name="tagline" value="${esc(e.tagline)}"></label><label>Type<select name="category"><option value="jetski" ${e.category === "jetski" ? "selected" : ""}>Jet ski</option><option value="quad" ${e.category === "quad" ? "selected" : ""}>Quad bike</option><option value="cruise" ${e.category === "cruise" ? "selected" : ""}>Cruise</option></select></label></div>
<label>Description<textarea name="description" rows="2">${esc(e.description)}</textarea></label>
<div class="row" style="margin-top:.8rem"><label>Durations &amp; price per person (minutes, price)<textarea name="durations" rows="3">${e.durations.map((d) => `${d.minutes}, ${d.price}`).join("\n")}</textarea></label><label>Slot times (comma separated)<input name="slots" value="${esc(e.slot_times.join(", "))}"></label><label>Capacity per slot<input type="number" name="cap" min="1" value="${e.capacity_per_slot}"></label><label>Max per booking<input type="number" name="max" min="1" value="${e.max_per_booking}"></label><label>Min age<input type="number" name="age" min="0" value="${e.min_age ?? 0}"></label><label style="align-content:end"><span><input type="checkbox" name="active" style="width:auto" ${e.active ? "checked" : ""}> Active</span></label></div>
<button class="btn" data-save="${e.id}">Save</button> <button class="btn no" data-del="${e.id}">Delete</button></form>`;
