// Local copy of the seed experiences/testimonials. Used ONLY to render the marketing pages when
// the backend is not connected. Bookings are never accepted from this data.
export const FALLBACK_EXPERIENCES = [
  { id: "local-1", category: "jetski", slug: "dam-runner", name: "Jet Skis", tagline: "Your first taste of speed",
    description: "A guided introduction on our fleet of premium jet skis. Learn the controls, carve wide turns and feel the open water.",
    durations: [{ minutes: 30, price: 800 }], slot_times: ["08:30","10:30","13:00","15:30"],
    capacity_per_slot: 6, max_per_booking: 4, min_age: 0, currency: "ZAR", image_url: "assets/img/jetski-lineup.jpg", video_url: "assets/video/jetski-hover.mp4" },
  { id: "local-3", category: "cruise", slug: "sunset-sail", name: "Boat Cruise", tagline: "Drink in the light",
    description: "Relax on a boat cruise across the water with friends and family.",
    durations: [{ minutes: 30, price: 350 }], slot_times: ["16:00","17:00"],
    capacity_per_slot: 24, max_per_booking: 12, min_age: 0, currency: "ZAR", image_url: "assets/img/cruise-golden.jpg", video_url: "" },
  { id: "local-5", category: "quad", slug: "trail-explorer", images: ["assets/img/quad-trail.jpg", "assets/img/quad-dune.jpg"], name: "Trail Explorer", tagline: "Dust, dirt and open views",
    description: "A guided quad bike ride along the shoreline trails with plenty of stops for photos. Suitable for first-timers.",
    durations: [{ minutes: 30, price: 400 }], slot_times: ["08:00","10:00","14:00","16:00"],
    capacity_per_slot: 8, max_per_booking: 4, min_age: 0, currency: "ZAR", image_url: "assets/img/quad-trail.jpg", video_url: "" },
];
export const FALLBACK_REVIEWS = [
  { author: "Sample Reviewer A", location: "Johannesburg", rating: 5, body: "The jet ski circuit was the highlight of our trip. Wind, spray and a crew that made us feel completely safe.", is_sample: true },
  { author: "Sample Reviewer B", location: "Polokwane", rating: 5, body: "Golden hour on the water was unforgettable — the light, the quiet, the music. We're already planning a return.", is_sample: true },
  { author: "Sample Reviewer C", location: "Thohoyandou", rating: 4, body: "Friendly team and a very smooth booking. The cruise was perfect for my sister's birthday.", is_sample: true },
  { author: "Sample Reviewer D", location: "Pretoria", rating: 5, body: "Premium from the first message to the last wave. Felt like a proper escape, not just an activity.", is_sample: true },
];
