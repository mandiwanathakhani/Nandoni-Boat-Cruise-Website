// Sends booking emails via Resend. Wire it to a Database Webhook on public.bookings (INSERT and UPDATE).
// Secrets:  supabase secrets set RESEND_API_KEY=... FROM_EMAIL="Nandoni Boat Cruise <bookings@yourdomain.com>"
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const esc = (s: string) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

serve(async (req) => {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return new Response(JSON.stringify({ sent: false, reason: "RESEND_API_KEY not configured" }), { status: 501 });

  const { type, record, old_record } = await req.json();
  if (!record) return new Response("ignored", { status: 200 });

  let subject = "", lead = "";
  if (type === "INSERT") {
    subject = `We received your request — ${record.reference}`;
    lead = "Thank you! Your reservation request has been received and is <b>awaiting confirmation</b> from our team.";
  } else if (type === "UPDATE" && old_record?.status !== record.status && record.status === "approved") {
    subject = `Booking confirmed — ${record.reference}`;
    lead = "Great news — your booking is <b>confirmed</b>. We look forward to seeing you on the water.";
  } else if (type === "UPDATE" && old_record?.status !== record.status && record.status === "rejected") {
    subject = `Booking update — ${record.reference}`;
    lead = "Unfortunately we couldn't confirm this booking. Please contact us to arrange another time.";
  } else return new Response("ignored", { status: 200 });

  const html = `<div style="font-family:Arial,sans-serif;color:#102C35;max-width:520px">
    <h2 style="color:#006B78">NANDONI BOAT CRUISE</h2><p>Hi ${esc(record.customer_name)},</p><p>${lead}</p>
    <p><b>Reference:</b> ${esc(record.reference)}<br><b>Date:</b> ${esc(record.day)} at ${esc(record.slot_time)}<br>
    <b>Participants:</b> ${record.participants}<br><b>Total:</b> ${esc(record.currency)} ${record.total_price}</p></div>`;

  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: Deno.env.get("FROM_EMAIL") ?? "onboarding@resend.dev", to: [record.customer_email], subject, html }),
  });
  return new Response(JSON.stringify({ sent: r.ok }), { status: r.ok ? 200 : 502 });
});
