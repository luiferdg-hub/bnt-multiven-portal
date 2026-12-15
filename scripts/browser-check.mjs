import { chromium } from "playwright";
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split("\n")
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => {
      const index = line.indexOf("=");
      return [line.slice(0, index), line.slice(index + 1)];
    }),
);

const base = process.env.BASE_URL || "http://127.0.0.1:3001";
const suffix = String(Date.now()).slice(-4);
const phone = `(786) 555-${suffix}`;
const order = `8${suffix}1`;
const newerOrder = `8${suffix}2`;
const imported = await fetch(`${base}/api/orders/import`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${env.IMPORT_API_KEY}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify([
    {
      orden: order,
      nombre: "Camila",
      apellido: "Hidden",
      telefono: phone,
      direccion: "8250 NW 27th ST #301",
      ciudad: "Doral",
      estado: "FL",
      zip: "33122",
      estatus: "en proceso",
      "fecha de envio": "01/12/2026",
      producto: "MisslimBra Wireless Comfort Bra",
      color: "Black",
      talla: "Medium",
      guia: "",
    },
    {
      orden: newerOrder,
      nombre: "Camila",
      telefono: `+1 ${phone}`,
      estatus: "enviado",
      guia: "1Z999AA10123456784",
      "forma de envio": "UPS",
      fecha: "10/12/2026",
      producto: "MisslimBra Wireless Comfort Bra",
      color: "Beige",
      talla: "Large",
    },
  ]),
});
if (!imported.ok) {
  console.error("import failed", imported.status, await imported.text());
  process.exit(1);
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const shots = "/tmp/misslim-shots";
await page.screenshot({ path: `${shots}-0.png` }).catch(() => {});
const { mkdirSync } = await import("node:fs");
mkdirSync("/opt/cursor/artifacts", { recursive: true });

await page.goto(base, { waitUntil: "networkidle" });
await page.waitForTimeout(1000);
await page.getByRole("link", { name: /Track my order/i }).waitFor();
const homeText = await page.locator("body").innerText();
if (!homeText.startsWith("MisslimBra") && !homeText.includes("MisslimBra")) throw new Error("brand missing");
if (!homeText.includes("Track my order")) throw new Error("track is not on the home page");
await page.screenshot({ path: "/opt/cursor/artifacts/home-phone.png", fullPage: true });

await page.getByLabel("Phone number").fill(phone);
await page.getByRole("button", { name: "Find my order" }).click();
await page.getByText(newerOrder).waitFor();
await page.getByText(order).waitFor();
const results = await page.locator("body").innerText();
if (results.includes("Hidden")) throw new Error("last name leaked");
if (results.includes("8250 NW 27th")) throw new Error("address leaked");
if (!results.includes("Camila")) throw new Error("first name missing");
const firstOrder = results.indexOf(newerOrder);
const secondOrder = results.indexOf(order);
if (firstOrder < 0 || secondOrder < 0 || firstOrder > secondOrder) {
  throw new Error(`orders are not newest first: ${firstOrder} ${secondOrder}`);
}
await page.screenshot({ path: "/opt/cursor/artifacts/track-results.png", fullPage: true });

await page.getByRole("button", { name: new RegExp(`Order ${order}`) }).click();
await page.getByText("Delayed").waitFor();
await page.getByRole("button", { name: "Request a refund" }).click();
await page.waitForURL("**/refund");
await page.getByRole("button", { name: "Find my order" }).click();
await page.getByText("This is not a refund approval").waitFor();
if ((await page.locator("body").innerText()).includes("8250 NW 27th ST #301, Doral")) {
  throw new Error("refund form showed the return address");
}
await page.locator("select:visible").first().selectOption("defective");
await page.locator("label:visible", { hasText: "Best phone for a call" }).locator("input").fill(phone);
await page.locator("label:visible", { hasText: "Best time to call" }).locator("input").fill("Weekday morning");
await page.locator("button:visible", { hasText: "Submit refund request" }).click();
await page.waitForURL("**/request/MB-*");
await page.getByRole("main").getByText(/not a refund approval|no es una aprobación/i).waitFor();
const refundPage = await page.locator("body").innerText();
if (!refundPage.toLowerCase().includes("not a refund approval") && !refundPage.toLowerCase().includes("no es una aprobación")) {
  throw new Error(`refund confirmation missing the agent message:\n${refundPage}`);
}
if (refundPage.includes("8250 NW 27th")) throw new Error("refund confirmation showed a shipping address");
await page.screenshot({ path: "/opt/cursor/artifacts/refund-waiting.png", fullPage: true });

await page.goto(`${base}/exchange`, { waitUntil: "networkidle" });
await page.waitForTimeout(800);
await page.getByRole("button", { name: "Español" }).click();
await page.getByText("Teléfono").waitFor();
await page.screenshot({ path: "/opt/cursor/artifacts/exchange-spanish.png", fullPage: true });
await page.getByLabel("Teléfono").fill(`+1 ${phone}`);
await page.getByLabel("Número de pedido (opcional)").fill(order);
await page.getByRole("button", { name: "Buscar mi pedido" }).click();
await page.locator("button:visible", { hasText: /^Beige$/ }).click();
await page.locator("button:visible", { hasText: /^Large$/ }).click();
await page.locator("select:visible").first().selectOption("too_small");
await page.locator("button:visible", { hasText: "Enviar cambio" }).click();
await page.waitForURL("**/request/MB-*");
await page.getByRole("main").getByText(/Brania /).waitFor();
const exchangePage = await page.locator("body").innerText();
if (!exchangePage.includes(`Brania ${order}, 8250 NW 27th ST #301, Doral, FL 33122`)) {
  throw new Error(`exchange address missing: ${exchangePage}`);
}
await page.screenshot({ path: "/opt/cursor/artifacts/exchange-address.png", fullPage: true });

await page.goto(`${base}/admin/login`, { waitUntil: "networkidle" });
await page.waitForTimeout(800);
await page.getByLabel("Email").fill("lfdiaz@smart-products.co");
await page.getByLabel("Password").fill(env.ADMIN_SEED_PASSWORD);
await page.getByRole("button", { name: "Sign in" }).click();
await page.getByText("Refunds needing a call").waitFor();
await page.screenshot({ path: "/opt/cursor/artifacts/admin-queues.png", fullPage: true });
await page.getByRole("link", { name: "Requests", exact: true }).click();
await page.getByText("Refund - needs agent call").first().waitFor();
await page.screenshot({ path: "/opt/cursor/artifacts/admin-requests.png", fullPage: true });

await browser.close();
console.log("browser checks passed");
