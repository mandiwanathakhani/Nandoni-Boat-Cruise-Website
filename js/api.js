import { CONFIG } from "./config.js";
import { FALLBACK_EXPERIENCES, FALLBACK_REVIEWS } from "./data.js";

export const isConfigured = () => Boolean(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);

let _client;
export async function getClient() {
  if (!isConfigured()) return null;
  if (_client) return _client;
  const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm");
  _client = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);
  return _client;
}

export const money = (n, cur = "ZAR") =>
  new Intl.NumberFormat(CONFIG.CURRENCY_LOCALE, { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(n);

export async function loadExperiences() {
  const db = await getClient();
  if (!db) return { rows: FALLBACK_EXPERIENCES, live: false };
  const { data, error } = await db.from("experiences").select("*").eq("active", true).order("sort_order");
  if (error || !data?.length) return { rows: FALLBACK_EXPERIENCES, live: false, error };
  return { rows: data, live: true };
}

export async function loadReviews() {
  const db = await getClient();
  if (!db) return FALLBACK_REVIEWS;
  const { data, error } = await db.from("testimonials").select("*").eq("published", true).order("created_at", { ascending: false });
  return error || !data?.length ? FALLBACK_REVIEWS : data;
}

export async function loadAvailability(experienceId, day) {
  const db = await getClient();
  if (!db) throw new Error("Booking backend is not connected.");
  const { data, error } = await db.rpc("get_availability", { p_experience: experienceId, p_day: day });
  if (error) throw new Error("Could not load availability. Please try again.");
  return data; // [{slot_time, remaining}]
}

export async function loadBlockedDays(experienceId) {
  const db = await getClient();
  if (!db) return new Set();
  const { data } = await db.from("blocked_dates").select("day, experience_id, slot_time")
    .is("slot_time", null).or(`experience_id.is.null,experience_id.eq.${experienceId}`).gte("day", new Date().toISOString().slice(0, 10));
  return new Set((data || []).map((r) => r.day));
}

export async function submitBooking(b) {
  const db = await getClient();
  if (!db) throw new Error("Booking backend is not connected, so this reservation cannot be placed yet.");
  const { data, error } = await db.rpc("create_booking", {
    p_experience: b.experienceId, p_day: b.day, p_slot: b.slot, p_duration: b.duration, p_participants: b.participants,
    p_name: b.name, p_email: b.email, p_phone: b.phone, p_notes: b.notes || "",
  });
  if (error) throw new Error(error.message || "Booking failed. Please try again.");
  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.reference) throw new Error("The server did not confirm the booking.");
  return row; // {reference,status,total_price,currency}
}

export async function startPayment(reference) {
  const db = await getClient();
  const { data, error } = await db.functions.invoke("create-payment", { body: { reference } });
  if (error || !data?.url) throw new Error(data?.error || "Online payment is not enabled yet.");
  return data.url;
}
