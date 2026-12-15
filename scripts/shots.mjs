import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
import pg from "pg";

const base = process.env.BASE_URL || "http://127.0.0.1:3002";
const env = Object.fromEntries(
  readFileSync(".env.local", "utf8").split("\n").filter((line) => line.includes("=")).map((line) => {
    const index = line.indexOf("=");
    return [line.slice(0, index), line.slice(index + 1)];
  }),
);
const orderNumbers = {
  bntTransit: "DEMO-BNT-CAMINO",
  bntDelay: "DEMO-BNT-DEMORA",
  bntDelivered: "DEMO-BNT-ENTREGADA",
  bntCod: "DEMO-BNT-COD",
  mvTransit: "DEMO-MV-CAMINO",
  mvDelay: "DEMO-MV-DEMORA",
  mvDelivered: "DEMO-MV-ENTREGADA",
  mvCod: "DEMO-MV-COD",
};
const databaseUrl = process.env.DATABASE_URL || env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required");
const pool = new pg.Pool({ connectionString: databaseUrl });
const found = await pool.query("select order_number, token from orders where order_number = any($1::text[])", [Object.values(orderNumbers)]);
await pool.end();
const byNumber = Object.fromEntries(found.rows.map((row) => [row.order_number, row.token]));
const tokens = Object.fromEntries(Object.entries(orderNumbers).map(([key, orderNumber]) => {
  const token = byNumber[orderNumber];
  if (!token) throw new Error(`Missing demo order ${orderNumber}`);
  return [key, token];
}));
mkdirSync("/opt/cursor/artifacts", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });

async function shot(path, url, text) {
  await page.goto(`${base}${url}`, { waitUntil: "networkidle" });
  if (text) await page.getByText(text).first().waitFor();
  await page.screenshot({ path: `/opt/cursor/artifacts/${path}`, fullPage: true });
}

await shot("bnt-track.png", `/t/${tokens.bntTransit}`, "En camino");
await shot("bnt-delayed.png", `/t/${tokens.bntDelay}`, "Hay una demora");
await shot("bnt-exchange.png", `/t/${tokens.bntDelivered}/exchange`, "Preguntas");
await shot("bnt-cod.png", `/t/${tokens.bntCod}`, "Paga con tarjeta");
await shot("multiven-track.png", `/t/${tokens.mvTransit}`, "En camino");
await shot("multiven-delayed.png", `/t/${tokens.mvDelay}`, "Hay una demora");
await shot("multiven-exchange.png", `/t/${tokens.mvDelivered}/exchange`, "Preguntas");
await shot("multiven-cod.png", `/t/${tokens.mvCod}`, "Paga con tarjeta");

await page.goto(`${base}/admin/login`, { waitUntil: "networkidle" });
await page.getByLabel("Email").fill(process.env.ADMIN_EMAIL || "");
await page.getByLabel("Password").fill(env.ADMIN_SEED_PASSWORD);
await page.getByRole("button", { name: "Sign in" }).click();
await page.getByText("Colas").first().waitFor();
await page.goto(`${base}/admin/delays?brand=bnt`, { waitUntil: "networkidle" });
await page.getByText("Demora por producto").waitFor();
await page.screenshot({ path: "/opt/cursor/artifacts/admin-delay-bnt.png", fullPage: true });
await page.goto(`${base}/admin/delays?brand=multiven`, { waitUntil: "networkidle" });
await page.getByRole("heading", { name: "Demora por producto" }).waitFor();
await page.screenshot({ path: "/opt/cursor/artifacts/admin-delay-multiven.png", fullPage: true });

const masked = await page.request.post(`${base}/api/lookup`, {
  data: { brand: "bnt", phone: "918-xxx-4728" },
});
const maskedBody = await masked.json();
if (!maskedBody.needsZip) throw new Error(`masked lookup should ask for ZIP ${JSON.stringify(maskedBody)}`);
const confirmed = await page.request.post(`${base}/api/lookup`, {
  data: { brand: "bnt", phone: "918-xxx-4728", zip: "33012" },
});
const confirmedBody = await confirmed.json();
if (!confirmedBody.orders?.[0]?.token) throw new Error("zip confirm failed");
const wrong = await page.request.post(`${base}/api/lookup`, {
  data: { brand: "bnt", phone: "918-xxx-4728", zip: "00000" },
});
const wrongBody = await wrong.json();
if (wrongBody.error !== "zip") throw new Error("bad zip should fail");

await browser.close();
console.log("shots ok");
