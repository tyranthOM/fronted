"use strict";

const STATUS_PAYLOAD = Object.freeze({
  festival: "Pratishtha",
  edition: "2026",
  state: "pre-theme-reveal",
  revealed: false,
  headline: "Theme Reveal Soon",
  lockedSections: [
    { key: "theme", label: "Theme", status: "Sealed" },
    { key: "events", label: "Events", status: "Sealed" },
    { key: "schedule", label: "Schedule", status: "Sealed" },
    { key: "registrations", label: "Registrations", status: "Sealed" }
  ],
  channels: [
    {
      name: "Instagram",
      url: "https://www.instagram.com/pratishtha_sakecfest/"
    },
    {
      name: "WhatsApp",
      url: "https://whatsapp.com/channel/0029Vant5jpD38COvx6OuR3w"
    },
    {
      name: "YouTube",
      url: "https://www.youtube.com/@PRATISHTHATheSAKECFest"
    }
  ]
});

const LOCKED_ROUTE_PREFIXES = Object.freeze([
  "/events",
  "/team",
  "/gallery",
  "/leaderboard",
  "/department-leaderboard",
  "/sign-up",
  "/signup",
  "/login",
  "/dashboard",
  "/announcements",
  "/partners",
  "/contact"
]);

module.exports = {
  STATUS_PAYLOAD,
  LOCKED_ROUTE_PREFIXES
};
