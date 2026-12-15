import { exportRows } from "@/lib/data";
import { currentAgent } from "@/lib/guard";

export async function GET(request: Request) {
  if (!(await currentAgent())) return new Response("Unauthorized", { status: 401 });
  const origin = new URL(request.url).origin;
  const csv = await exportRows(origin);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=tracking-links.csv",
    },
  });
}
