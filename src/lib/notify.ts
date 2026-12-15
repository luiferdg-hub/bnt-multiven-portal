export async function notifyCardPayment(input: {
  brand: string;
  orderNumber: string;
  customerName: string;
  amount: string;
  stripeUrl: string;
  status: string;
  tracking: string;
}) {
  const hook = process.env.SLACK_WEBHOOK_URL;
  if (!hook) return "not_configured" as const;
  const text = [
    `Pago con tarjeta · ${input.brand.toUpperCase()}`,
    `Pedido ${input.orderNumber}`,
    `Cliente: ${input.customerName}`,
    `Monto: ${input.amount}`,
    `Stripe: ${input.stripeUrl}`,
    `Picallex: ${input.status || "—"}`,
    `Rastreo: ${input.tracking || "—"}`,
  ].join("\n");
  try {
    const response = await fetch(hook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    return response.ok ? ("sent" as const) : ("failed" as const);
  } catch {
    return "failed" as const;
  }
}
