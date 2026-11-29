// Payment hook — returns 501 until a gateway is configured. Example below uses Stripe Checkout.
// For South Africa you may prefer PayFast/Yoco/Paystack: replace the fetch call with that provider's API.
// Secrets: STRIPE_SECRET_KEY, SITE_URL, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, apikey" };

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const stripe = Deno.env.get("STRIPE_SECRET_KEY");
  if (!stripe) return new Response(JSON.stringify({ error: "Online payment is not configured yet." }), { status: 501, headers: cors });

  const { reference } = await req.json();
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: b } = await db.from("bookings").select("*").eq("reference", reference).single();
  if (!b) return new Response(JSON.stringify({ error: "Booking not found" }), { status: 404, headers: cors });

  const site = Deno.env.get("SITE_URL")!;
  const body = new URLSearchParams({
    mode: "payment", "success_url": `${site}/?paid=${reference}`, "cancel_url": `${site}/?cancelled=${reference}`,
    "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": b.currency.toLowerCase(),
    "line_items[0][price_data][unit_amount]": String(Math.round(b.total_price * 100)),
    "line_items[0][price_data][product_data][name]": `Nandoni booking ${reference}`, client_reference_id: reference,
  });
  const r = await fetch("https://api.stripe.com/v1/checkout/sessions", { method: "POST", headers: { Authorization: `Bearer ${stripe}` }, body });
  const s = await r.json();
  if (!r.ok) return new Response(JSON.stringify({ error: "Payment provider error" }), { status: 502, headers: cors });
  // Mark paid ONLY from the provider's webhook, never from the browser.
  await db.from("bookings").update({ payment_status: "pending" }).eq("reference", reference);
  return new Response(JSON.stringify({ url: s.url }), { headers: { ...cors, "Content-Type": "application/json" } });
});
