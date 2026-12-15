# BNT and Multiven order portal

Two brand portals in one app. Customers open a private link, or look up an order by phone. Spanish is the default. English is the toggle in the header.

Routes:

- `/` pick BNT or Multiven
- `/bnt` and `/multiven` phone lookup
- `/t/<token>` the private tracking page for one order
- `/admin` agent console

## Customer lookup

The link `/t/<token>` is created when the order is imported. It is the link to send by SMS or WhatsApp.

The main way in is the phone number on `/bnt` or `/multiven`. Picallex masks phones like `918-xxx-4728`. Those match on area code plus the last 4 digits, then the ZIP. Only orders with that ZIP are listed. A full phone matches exactly and skips the ZIP. If several orders match, they appear newest first (fecha de ingreso, or fecha de envío). Each card shows the date, a short item summary, a status badge, and a partial order number. Tapping one opens tracking. One match opens tracking directly. From an order, **Ver mis otros pedidos** returns to that list. The private `/t/<token>` link still works when it is sent later.

The page shows a first name, items, status, dates, and tracking. It does not show the street address.

The status line is Ingresada, Enviada, En camino, Entregada. En camino is an order marked ENVIADA that already has a tracking number.

After delivery, the customer can request a size exchange. The exchange page includes the return address and the FAQ (sizing, how exchanges work, timelines). Those texts are placeholders until an owner replaces them in Ajustes. There is no refund form. The page has a tap-to-call button:

- BNT: (754) 283-6044
- Multiven: (786) 464-8163

COD orders whose payment is Money Order show **Paga con tarjeta** only when `STRIPE_SECRET_KEY` starts with `sk_`. Without that key the button is not shown.

## Delays

Admin → Demoras. Pick a brand and a product (optional SKU and date range). Set a reason and a new ship date. Every unshipped order that contains that product is updated. The new delivery date is the ship date plus 4 business days. On the customer page, a carrier tracking estimate overrides that, and a delivered order is shown as delivered. A delay is cleared when an import adds a tracking number.

## Import API

`POST /api/orders/import`

```
Authorization: Bearer $IMPORT_API_KEY
```

JSON:

```bash
curl -X POST "$APP_URL/api/orders/import" \
  -H "Authorization: Bearer $IMPORT_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"brand":"bnt","orders":[{"Id Orden":"1001","Status":"ENVIADA","Fecha de Envio":"12/12/2026","Customer Name":"Ana Lopez","Zip":"33122","Payment":"Money Order","Monto":"49.99","Shiped Via":"UPS GROUND","Tracking #":"1Z999AA10123456784","telefono":"754-201-1001","Producto":"Serum","Talla":"M"}]}'
```

`brand` is `bnt` or `multiven`. CSV uses the same header mapping and `?brand=bnt` (or `multiven`). Several rows with the same Id Orden become line items. Orders are upserted by brand + order number. A new order gets a tracking token.

Picallex columns that map automatically: User Grupo, Id Orden, Skybill #, Status, Fecha de Envio, Customer Name, Addres, Zip, Zip+4, City, State, Monto, COD, Payment, Shiped Via, Tracking #, Tracking COD, Grupo. Status values: PAGADA, ENVIADA, CANCELADA, ENTREGADA, RETORNADA, CONFIRMADA, COBRO TARJETA, RETORNADA BODEGA, INGRESADA, HOLD, RETORNO PAGADO, DEVOLUCION T.C.

Tracking link for a messaging tool:

```bash
curl -H "Authorization: Bearer $IMPORT_API_KEY" \
  "$APP_URL/api/orders/link?brand=bnt&orderNumber=1001"
```

The response is `{ brand, orderNumber, token, url }`. Admin → Pedidos and the CSV export (`/api/admin/export`) also include the link.

## Admin

Sign in at `/admin/login`. Owner accounts are created on first boot from `ADMIN_SEED_PASSWORD`. An owner adds a new agent under Agentes, then generates a one-time code for that email. The agent opens **Create your password**, enters the code, and chooses a password. The code works once and expires after 48 hours. Owner accounts cannot be created from that page.

Queues: cambios, pagos con tarjeta, demoras. Settings are per brand (return address, policy, FAQ, phone, sizes). **Borrar pedidos demo** removes the seeded DEMO orders.

## Keys that are still unset

| Variable | When it is needed |
| --- | --- |
| `STRIPE_SECRET_KEY` | Shows **Paga con tarjeta** and opens Checkout. Metadata includes brand and order number. |
| `STRIPE_WEBHOOK_SECRET` | `POST /api/stripe/webhook` marks the order Pagado con tarjeta and opens the admin alert. |
| `SLACK_WEBHOOK_URL` | Optional Slack message on that payment. |
| `EASYPOST_API_KEY` or `SHIPPO_API_KEY` | Live delivery date. |
| `USPS_CONSUMER_KEY` and `USPS_CONSUMER_SECRET` | USPS tracking. |
| `UPS_CLIENT_ID` and `UPS_CLIENT_SECRET` | UPS tracking. |

Without carrier keys, the page links to the carrier and estimates delivery from the ship date.

## Local

```bash
cp .env.example .env.local
npm install
npm run db:setup
npm run dev
```

`DATABASE_URL` is Postgres. On first boot the app creates tables, the two owners, brand settings, and labeled demo orders.
