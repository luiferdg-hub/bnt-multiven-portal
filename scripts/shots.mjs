import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";

const base = process.env.BASE_URL || "http://127.0.0.1:3002";
const env = Object.fromEntries(
  readFileSync(".env.local", "utf8").split("\n").filter((line) => line.includes("=")).map((line) => {
    const index = line.indexOf("=");
    return [line.slice(0, index), line.slice(index + 1)];
  }),
);
const tokens = {
  bntTransit: "bQqpLCQK5qjIBdL7C5PtewJpJc1ptx3d",
  bntDelay: "1GUCfEqQRMJEcKjd3zHSehWNhTU-O-DN",
  bntDelivered: "dare4Kp5QuYYRuJNQHcYfzjCrEHhJQLS",
  bntCod: "qYN9eJMz-HNMAKHykgWTtyehSVKFJW52",
  mvTransit: "Tq_pyRh_eyMXr0GlFLlBnz1sLuU7d-MQ",
  mvDelay: "JflFbQjf-0IoHNkpX53QOuILf93hiSND",
  mvDelivered: "uQQTXmabMt9iJOC7SA-IV3HHzzfTML2S",
  mvCod: "Ty5ZY7AKurDua0d2jrLIP6wP6zAfESDU",
};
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
await page.getByLabel("Email").fill("lfdiaz@smart-products.co");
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
