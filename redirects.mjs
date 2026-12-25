import { writeFileSync } from "node:fs";
const origin = process.env.BACKEND_ORIGIN?.trim() || "https://saif-back.netlify.app";
const url = new URL(origin);
if (url.protocol !== "https:" || url.origin !== origin.replace(/\/$/, "") || url.hostname === new URL(process.env.URL || "https://localhost").hostname)
  throw new Error("BACKEND_ORIGIN must be the separate HTTPS backend origin");
const target = url.origin + "/api/:splat 200!";
writeFileSync("dist/_redirects", "/api/* " + target + "\n/* /index.html 200\n");
