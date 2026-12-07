// ── Site configuration — edit these values (no build step needed) ──
export const CONFIG = {
  // Supabase → Project Settings → API. The anon key is safe to expose; RLS protects the data.
  SUPABASE_URL: "https://guipkusrtqlxccieijwj.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_hXgYGG__bPiaq9UjOasVdA_H-rPt96a",

  PAYMENTS_ENABLED: false, // set to true once an online payment provider is connected

  // PLACEHOLDERS — replace with real business details
  PHONE_DISPLAY: "+27 76 600 0598",
  PHONE_TEL: "+27766000598",
  WHATSAPP_NUMBER: "27766000598",           // international format, digits only
  EMAIL: "hulisaniramovha999@gmail.com",
  ADDRESS: "Nandoni Dam, Limpopo, South Africa",
  SOCIAL: {
    Instagram: "https://www.instagram.com/nandoni.boatcruise/",
    TikTok: "https://www.tiktok.com/@nandoni.boat.cruise",
  },

  // Optional 3D model. Drop a .glb here to replace the built-in placeholder jet ski.
  MODEL_URL: "assets/models/jetski.glb",
  CURRENCY_LOCALE: "en-ZA",
};
