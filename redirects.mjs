import { writeFileSync } from "node:fs";
const origin = process.env.BACKEND_ORIGIN?.trim();
let target = "/api-unavailable.json 404!";
if (origin) {
  const url = new URL(origin);
  if (url.protocol !== "https:" || url.origin !== origin.replace(/\/$/, "") || url.hostname === new URL(process.env.URL || "https://localhost").hostname)
    throw new Error("BACKEND_ORIGIN must be the separate HTTPS backend origin");
  target = url.origin + "/api/:splat 200!";
} else console.warn("Set BACKEND_ORIGIN on Netlify and rebuild to enable login.");
writeFileSync("dist/api-unavailable.json", JSON.stringify({error:"لم يتم ربط خادم المحاسبة بعد"}));
writeFileSync("dist/_redirects", "/api/* " + target + "\n/* /index.html 200\n");
