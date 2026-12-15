import assert from "node:assert/strict";
import test from "node:test";
import { autoMap, deliveryWindow, isMoneyOrder, mapStatus, maskOrderNumber, parsePhone, timelineStep, zipsMatch } from "./domain";

test("masked picallex phones keep area code and last 4", () => {
  const masked = parsePhone("918-xxx-4728");
  assert.equal(masked.masked, true);
  assert.equal(masked.area, "918");
  assert.equal(masked.last4, "4728");
  assert.equal(masked.digits, null);
  const full = parsePhone("(754) 283-6044");
  assert.equal(full.digits, "7542836044");
  assert.equal(full.area, "754");
  assert.equal(full.last4, "6044");
});

test("timeline and money order", () => {
  assert.equal(mapStatus("ENVIADA").status, "enviada");
  assert.equal(mapStatus("ENTREGADA").status, "entregada");
  assert.equal(timelineStep("enviada", "1Z999"), "en_camino");
  assert.equal(timelineStep("enviada", ""), "enviada");
  assert.equal(timelineStep("entregada", "1Z"), "entregada");
  assert.equal(isMoneyOrder("Money Order"), true);
  assert.equal(isMoneyOrder("Credit Card"), false);
  assert.equal(zipsMatch("33122-1234", "33122"), true);
  assert.equal(maskOrderNumber("277958"), "••7958");
  assert.equal(maskOrderNumber("DEMO-BNT-CAMINO"), "••MINO");
});

test("delivery estimate and picallex headers", () => {
  const window = deliveryWindow("2026-12-11", "USPS");
  assert.equal(window.from, "2026-12-16");
  assert.equal(window.to, "2026-12-18");
  const mapping = autoMap(["Id Orden", "Status", "Fecha de Envio", "Shiped Via", "Tracking #", "Payment", "Addres", "Zip"]);
  assert.equal(mapping[0], "orderNumber");
  assert.equal(mapping[1], "status");
  assert.equal(mapping[2], "shipDate");
  assert.equal(mapping[3], "carrier");
  assert.equal(mapping[4], "tracking");
});
