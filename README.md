# Nandoni Boat Cruise
Plain HTML/CSS/JS site (no build step) + Supabase backend.

1. Open `supabase/schema.sql` in the Supabase SQL editor and run it. Create a user, then add them to `admins` (command at bottom of the file).
2. Put your Supabase URL + anon key in `js/config.js`; also set phone, WhatsApp, email, socials.
3. Optional: deploy `supabase/functions/send-confirmation` (Resend email, hooked to a DB webhook on `bookings`) and `create-payment` (Stripe example; returns 501 until configured).
4. Host the folder on any static host (Netlify, Vercel, GitHub Pages) or run `python3 -m http.server`.
Admin dashboard: `/admin/`. Videos/images in `assets/` are generated placeholders — replace with real footage.
Until Supabase is connected, bookings are disabled (the site says so; nothing is faked).
