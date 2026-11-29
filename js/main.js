import { CONFIG } from "./config.js";
import { loadExperiences, money } from "./api.js";
import { initBooking } from "./booking.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine = matchMedia("(hover:hover) and (pointer:fine)").matches;
const mobile = matchMedia("(max-width:800px)").matches;

/* Intro */
(function intro() {
  const el = $("#loader"); if (!el) return;
  const full = !!$("#heroVideo");
  const at = (ms, fn) => setTimeout(fn, ms);
  const end = () => { el.classList.add("done"); document.body.classList.add("ready"); };
  const add = (c) => el.classList.add(c);
  if (reduce) return end();
  requestAnimationFrame(() => add("in"));
  if (!full) { $(".intro__disc", el)?.remove(); at(1200, end); return; }
  at(1100, () => add("line"));
  at(2000, () => add("dot"));
  at(2800, () => add("pill"));
  at(3700, () => { add("circle"); add("tint"); });
  at(5000, () => add("burst"));
  at(6500, end);
})();

/* Split brand text */
$$("[data-split]").forEach((el) => {
  const t = el.textContent; el.textContent = "";
  [...t].forEach((ch, i) => { const s = document.createElement("i"); s.textContent = ch === " " ? " " : ch; s.style.setProperty("--i", i); el.appendChild(s); });
});

/* Nav */
const nav = $("#nav"), links = $("#navLinks"), toggle = $("#navToggle");
let lastY = 0;
addEventListener("scroll", () => {
  const y = scrollY; nav.classList.toggle("scrolled", y > 60);
  nav.classList.toggle("hide", y > lastY && y > 500 && !links.classList.contains("open")); lastY = y;
}, { passive: true });
toggle.addEventListener("click", () => {
  const open = links.classList.toggle("open"); toggle.setAttribute("aria-expanded", open);
  toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu"); document.body.style.overflow = open ? "hidden" : "";
});
links.addEventListener("click", (e) => { if (e.target.closest("a")) { links.classList.remove("open"); toggle.setAttribute("aria-expanded", false); document.body.style.overflow = ""; } });
const secs = $$("main section[id]");
new IntersectionObserver((en) => en.forEach((e) => { if (e.isIntersecting) $$(".nav__links a").forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id)); }), { rootMargin: "-45% 0px -50% 0px" }).observe && secs.forEach((s) => new IntersectionObserver((en) => en.forEach((e) => { if (e.isIntersecting) $$(".nav__links a").forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + s.id)); }), { rootMargin: "-45% 0px -50% 0px" }).observe(s));

if ($("#heroVideo")) {
/* Hero video */
const hv = $("#heroVideo"), ht = $("#heroToggle");
hv.src = "assets/video/hero.mp4";
hv.poster = "assets/img/hero.jpg";
let userPaused = false;
const playHero = () => hv.play().catch(() => { ht.setAttribute("aria-pressed", "true"); });
playHero();
ht.addEventListener("click", () => {
  if (hv.paused) { hv.play(); userPaused = false; ht.setAttribute("aria-pressed", "false"); ht.setAttribute("aria-label", "Pause background video"); }
  else { hv.pause(); userPaused = true; ht.setAttribute("aria-pressed", "true"); ht.setAttribute("aria-label", "Play background video"); }
});
new IntersectionObserver(([e]) => { if (!userPaused) e.isIntersecting ? hv.play().catch(() => {}) : hv.pause(); }).observe($("#top"));

}
/* Lazy videos */
const lazyVid = new IntersectionObserver((en) => en.forEach((e) => {
  const v = e.target;
  if (e.isIntersecting) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); } else v.pause();
}), { rootMargin: "200px" });
$$("[data-lazy-video]").forEach((v) => lazyVid.observe(v));

/* Reveal + counters */
const io = new IntersectionObserver((en) => en.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .15 });
const watchReveal = (root = document) => $$("[data-reveal]", root).forEach((el) => io.observe(el));
watchReveal();
const co = new IntersectionObserver((en) => en.forEach((e) => {
  if (!e.isIntersecting) return; co.unobserve(e.target);
  const el = e.target, end = +el.dataset.count, suf = el.dataset.suffix || "", t0 = performance.now(), d = 1800;
  const step = (t) => { const k = Math.min((t - t0) / d, 1), v = Math.round(end * (1 - Math.pow(1 - k, 4))); el.textContent = v.toLocaleString("en-ZA").replace(/\s/g, ",") + suf; if (k < 1) requestAnimationFrame(step); };
  reduce ? (el.textContent = end.toLocaleString("en-ZA") + suf) : requestAnimationFrame(step);
}), { threshold: .6 });
$$("[data-count]").forEach((el) => co.observe(el));

/* Parallax + video band + hero mouse */
const heroMedia = $("#heroMedia"), heroContent = $(".hero__content"), vband = $("#vband"), vf = $("#vbandFrame"), par = $$("[data-parallax]");
let ticking = false;
function onScroll() {
  ticking = false; if (reduce) return;
  const y = scrollY, vh = innerHeight;
  if (heroMedia && y < vh * 1.3) { heroMedia.style.transform = `translate3d(0,${y * .25}px,0) scale(1.05)`; heroContent.style.transform = `translate3d(0,${y * -.12}px,0)`; heroContent.style.opacity = Math.max(0, 1 - y / (vh * .9)); }
  if (vband) { const r = vband.getBoundingClientRect(), prog = Math.min(Math.max(-r.top / (r.height - vh), 0), 1), k = Math.min(prog * 2.2, 1);
  vf.style.setProperty("--cx", (12 * (1 - k)).toFixed(2) + "%"); vf.style.setProperty("--cy", (18 * (1 - k)).toFixed(2) + "%"); vf.style.setProperty("--s", (1.2 - .2 * k).toFixed(3)); }
  if (innerWidth <= 900) par.forEach((el) => (el.style.translate = ""));
  else par.forEach((el) => { const b = el.getBoundingClientRect(); el.style.translate = `0 ${((b.top + b.height / 2 - vh / 2) * +el.dataset.parallax).toFixed(1)}px`; });
}
addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true }); onScroll();
if (fine && !reduce && heroMedia) {
  const hero = $("#top"), glass = $(".hero__glass");
  hero.addEventListener("mousemove", (e) => {
    const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
    hero.style.setProperty("--mx", x * -40 + "px"); hero.style.setProperty("--my", y * -20 + "px");
    heroMedia.style.setProperty("translate", `${x * -18}px ${y * -10}px`); glass.style.transform = `translate(${x * 14}px,${y * 10}px)`;
  });
}

/* Cursor + magnetic */
if (fine) {
  document.body.classList.add("has-cursor");
  const c = $("#cursor"), ring = $("b", c), dot = $("i", c); let x = 0, y = 0, rx = 0, ry = 0;
  addEventListener("mousemove", (e) => { x = e.clientX; y = e.clientY; dot.style.transform = `translate(${x}px,${y}px)`; });
  (function loop() { rx += (x - rx) * .16; ry += (y - ry) * .16; ring.style.transform = `translate(${rx}px,${ry}px)`; requestAnimationFrame(loop); })();
  document.addEventListener("mouseover", (e) => {
    const t = e.target.closest("[data-cursor],.card,.tile,video"); const on = !!t;
    c.classList.toggle("is-big", on); ring.textContent = on ? (t.dataset?.cursor || (t.matches(".tile") ? "View" : t.matches(".card") ? "Book" : "")) : "";
  });
  document.addEventListener("mousemove", (e) => {
    const m = e.target.closest(".magnetic"); $$(".magnetic").forEach((b) => { if (b !== m) b.style.transform = ""; });
    if (m) { const r = m.getBoundingClientRect(); m.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .3}px,${(e.clientY - r.top - r.height / 2) * .4}px)`; }
  });
}

/* Quick booking → wizard */
if ($("#quickGo")) {
let quickType = "jetski";
$$("[data-quick-type]").forEach((b) => b.addEventListener("click", () => { quickType = b.dataset.quickType; $$("[data-quick-type]").forEach((x) => { x.classList.toggle("is-on", x === b); x.setAttribute("aria-pressed", x === b); }); }));
const qd = $("#quickDate"); const today = new Date(); const todayStr = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10); qd.min = todayStr; if (!qd.value) qd.value = todayStr;
$("#quickGo").addEventListener("click", () => document.dispatchEvent(new CustomEvent("nbc:book", { detail: { category: quickType, day: qd.value || null } })));
}

/* Experience cards */
const LABEL = { jetski: "Jet ski", quad: "Quad bike", cruise: "Cruise" };
const NOTE = "Showing sample experiences. Connect Supabase (js/config.js) to enable live booking.";
function card(e) {
  const from = Math.min(...e.durations.map((d) => +d.price));
  const el = document.createElement("article"); el.className = "card"; el.tabIndex = 0;
  el.innerHTML = `<div class="card__media"><img loading="lazy" src="${esc(e.image_url || "assets/img/scene-day.jpg")}" alt=""><video muted loop playsinline preload="none" data-src="${esc(e.video_url || "")}" aria-hidden="true"></video></div>
  ${["dam-runner","trail-explorer","sunset-sail"].includes(e.slug) ? "" : `<img class="card__art" loading="lazy" src="assets/img/art-${esc(e.category)}.svg" alt="${LABEL[e.category]} illustration">`}<div class="card__body"><span class="card__tag">${LABEL[e.category]} · ${esc(e.tagline || "")}</span><h4>${esc(e.name)}</h4>
  <p>${esc(e.description)} ${e.min_age ? `Min. age ${+e.min_age}.` : ""}</p>
  <div class="pills">${e.durations.map((d) => `<span>${+d.minutes} min · ${money(+d.price, e.currency)}</span>`).join("")}</div>
  <div class="card__foot"><div class="price"><small>From / person</small><b>${money(from, e.currency)}</b></div>
  <button class="btn btn--primary btn--sm magnetic">${e.category === "cruise" ? "Book this cruise" : "Book this experience"}</button></div></div>`;
  const v = $("video", el);
  const play = () => { if (!v.dataset.src) return; if (!v.src) v.src = v.dataset.src; v.play().then(() => el.classList.add("is-playing")).catch(() => {}); };
  const stop = () => { v.pause(); el.classList.remove("is-playing"); };
  if (["dam-runner", "sunset-sail"].includes(e.slug)) {
    el.dataset.hover = "1";
    el.addEventListener("mouseenter", play); el.addEventListener("mouseleave", stop); el.addEventListener("focusin", play); el.addEventListener("focusout", stop);
  } else new IntersectionObserver(([en]) => { if (en.isIntersecting) play(); else stop(); }, { rootMargin: "200px" }).observe(el);
  $("button", el).addEventListener("click", () => !$("#wizard") ? (location.href = "rides.html#book") : document.dispatchEvent(new CustomEvent("nbc:book", { detail: { category: e.category, experienceId: e.id } })));
  if (e.images && e.images.length > 1) {
    const media = $(".card__media", el); $("img", media).remove();
    const sl = document.createElement("div"); sl.className = "card__slides";
    sl.innerHTML = e.images.map((u) => `<img loading="lazy" src="${esc(u)}" alt="">`).join("");
    media.prepend(sl);
    const dots = document.createElement("div"); dots.className = "card__dots";
    dots.innerHTML = e.images.map((_, k) => `<i class="${k ? "" : "on"}"></i>`).join("");
    const nav = (dir, label) => {
      const b = document.createElement("button"); b.type = "button"; b.className = `card__nav card__nav--${dir}`; b.setAttribute("aria-label", label); b.textContent = dir === "p" ? "‹" : "›";
      b.addEventListener("click", (ev) => { ev.stopPropagation(); sl.scrollBy({ left: (dir === "p" ? -1 : 1) * sl.clientWidth, behavior: "smooth" }); });
      return b;
    };
    el.append(dots, nav("p", "Previous photo"), nav("n", "Next photo"));
    sl.addEventListener("scroll", () => { const k = Math.round(sl.scrollLeft / sl.clientWidth); [...dots.children].forEach((x, n) => x.classList.toggle("on", n === k)); }, { passive: true });
  }
  return el;
}
if ($("#cards-jetski")) {
const exps = await loadExperiences();
for (const cat of ["jetski", "quad", "cruise"]) { const box = $("#cards-" + cat); exps.rows.filter((e) => e.category === cat).forEach((e) => box.appendChild(card(e))); }
if ($("#wizard")) initBooking(exps);
}

if ($("#mosaic")) {
/* Gallery */
const MEDIA = [
  { t: "vid", s: "assets/video/experience-1.mp4", p: "assets/img/experience-1.jpg", c: "Behind the scenes", cat: "bts", h: 2 },
  { t: "vid", s: "assets/video/experience-2.mp4", p: "assets/img/experience-2.jpg", c: "Behind the scenes", cat: "bts", h: 2 },
  { t: "vid", s: "assets/video/experience-3.mp4", p: "assets/img/experience-3.jpg", c: "Behind the scenes", cat: "bts", h: 2 },
  { t: "vid", s: "assets/video/experience-4.mp4", p: "assets/img/experience-4.jpg", c: "Behind the scenes", cat: "bts", h: 2 },
  { t: "vid", s: "assets/video/experience-5.mp4", p: "assets/img/experience-5.jpg", c: "Behind the scenes", cat: "bts", h: 2 },
  { t: "vid", s: "assets/video/experience-6.mp4", p: "assets/img/experience-6.jpg", c: "Behind the scenes", cat: "bts", h: 2 },
  { t: "vid", s: "assets/video/experience-7.mp4", p: "assets/img/experience-7.jpg", c: "Behind the scenes", cat: "bts", h: 2 },
  { t: "vid", s: "assets/video/experience-8.mp4", p: "assets/img/experience-8.jpg", c: "Behind the scenes", cat: "bts", h: 2 },
  { t: "vid", s: "assets/video/behind-scenes.mp4", p: "assets/img/behind-scenes.jpg", c: "Behind the scenes", cat: "bts" },
];
const mosaic = $("#mosaic");
MEDIA.forEach((m, i) => {
  const b = document.createElement("button"); b.className = `tile ${m.w ? "w2" : ""} ${m.h ? "h2" : ""}`; b.dataset.cat = m.cat; b.dataset.i = i; b.setAttribute("aria-label", `Open ${m.c}`);
  b.innerHTML = (m.t === "vid" ? `<video src="${m.s}" poster="${m.p}" autoplay muted loop playsinline preload="auto" aria-hidden="true"></video>` : `<img loading="lazy" src="${m.s}" alt="${esc(m.c)}">`) + `<span>${esc(m.c)}</span>`;
  mosaic.appendChild(b);
});
$$(".chips button").forEach((b) => b.addEventListener("click", () => {
  $$(".chips button").forEach((x) => x.classList.toggle("is-on", x === b));
  $$(".tile").forEach((t) => t.classList.toggle("hide", b.dataset.filter !== "all" && t.dataset.cat !== b.dataset.filter));
}));
const lb = $("#lightbox"), fig = $("#lbFig"); let cur = 0, opener = null;
const visible = () => $$(".tile:not(.hide)").map((t) => +t.dataset.i);
function show(i) {
  cur = i; const m = MEDIA[i]; fig.innerHTML = "";
  const el = m.t === "vid" ? Object.assign(document.createElement("video"), { src: m.s, controls: true, autoplay: true, playsInline: true, poster: m.p }) : Object.assign(document.createElement("img"), { src: m.s, alt: m.c });
  const cap = document.createElement("figcaption"); cap.textContent = m.c; fig.append(el, cap);
}
function openLb(i) { opener = document.activeElement; show(i); lb.hidden = false; document.body.style.overflow = "hidden"; $("#lbClose").focus(); }
function closeLb() { lb.hidden = true; fig.innerHTML = ""; document.body.style.overflow = ""; opener?.focus(); }
const step = (d) => { const v = visible(); show(v[(v.indexOf(cur) + d + v.length) % v.length]); };
mosaic.addEventListener("click", (e) => { const t = e.target.closest(".tile"); if (t) openLb(+t.dataset.i); });
$("#lbClose").onclick = closeLb; $("#lbPrev").onclick = () => step(-1); $("#lbNext").onclick = () => step(1);
lb.addEventListener("click", (e) => { if (e.target === lb) closeLb(); });
addEventListener("keydown", (e) => { if (lb.hidden) return; if (e.key === "Escape") closeLb(); if (e.key === "ArrowLeft") step(-1); if (e.key === "ArrowRight") step(1); });

}
if ($("#acc")) {
/* FAQ */
$$("#acc .acc__item>button").forEach((b) => b.addEventListener("click", () => {
  const open = b.getAttribute("aria-expanded") === "true";
  $$("#acc .acc__item>button").forEach((x) => x.setAttribute("aria-expanded", "false")); b.setAttribute("aria-expanded", String(!open));
}));

}
if ($("#waBtn")) {
/* Contact */
const wa = $("#waBtn"); wa.href = `https://wa.me/${CONFIG.WHATSAPP_NUMBER}?text=${encodeURIComponent("Hi Nandoni Boat Cruise, I'd like to make a booking.")}`;
const ph = $("#cPhone"); ph.textContent = CONFIG.PHONE_DISPLAY; ph.href = "tel:" + CONFIG.PHONE_TEL;
const em = $("#cEmail"); em.textContent = CONFIG.EMAIL; em.href = "mailto:" + CONFIG.EMAIL;
$("#cAddr").textContent = CONFIG.ADDRESS;
$("#social").innerHTML = Object.entries(CONFIG.SOCIAL).map(([n, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a></li>`).join("");
$("#yr").textContent = new Date().getFullYear();

}
{ const yr = $("#yr"); if (yr) yr.textContent = new Date().getFullYear(); }

/* If a browser blocks autoplay, start every visible video on the first touch or scroll */
{
  const kick = () => document.querySelectorAll("video").forEach((v) => {
    const r = v.getBoundingClientRect();
    if (!v.closest("[data-hover]") && v.paused && r.bottom > 0 && r.top < innerHeight && (v.src || v.currentSrc)) v.play().catch(() => {});
  });
  ["pointerdown", "touchstart", "scroll", "keydown"].forEach((t) => addEventListener(t, kick, { passive: true, once: false }));
}

/* Reviews */
if ($("#revForm")) {
  const KEY = "nandoni_reviews", list = $("#revList"), f = $("#revForm");
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; } };
  const save = (a) => { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch {} };
  const draw = () => {
    const a = load(); $("#revEmpty").hidden = a.length > 0;
    list.querySelectorAll(".revitem").forEach((n) => n.remove());
    a.slice().reverse().forEach((r) => list.insertAdjacentHTML("beforeend", `<article class="revitem"><div class="stars" aria-label="${r.rating} out of 5">${"★".repeat(r.rating)}${"☆".repeat(5 - r.rating)}</div><p>${esc(r.body)}</p><footer>${esc(r.name)} · ${esc(r.date)}</footer></article>`));
  };
  f.addEventListener("submit", (ev) => {
    ev.preventDefault(); const d = Object.fromEntries(new FormData(f)); const err = $("#revErr");
    if (d.name.trim().length < 2) { err.textContent = "Please enter your name."; return; }
    if (d.body.trim().length < 5) { err.textContent = "Please write a few words about your experience."; return; }
    err.textContent = "";
    const r = { name: d.name.trim(), rating: +d.rating, body: d.body.trim(), date: new Date().toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" }) };
    const a = load(); a.push(r); save(a); draw(); f.reset();
    const msg = `Hi Nandoni Boat Cruise, here is my review:\n\n*Name:* ${r.name}\n*Rating:* ${r.rating}/5\n*Review:* ${r.body}`;
    const note = $("#revNote"); note.hidden = false;
    note.innerHTML = `Thank you! Your review is saved below. <a href="https://wa.me/${CONFIG.WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener"><b>Send it to us on WhatsApp</b></a> so we can share it with everyone.`;
  });
  draw();
}
