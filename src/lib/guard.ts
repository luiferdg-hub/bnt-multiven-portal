import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "./auth";
import { getAgent } from "./data";

type AgentRow = { email: string; name: string; role: string };

export async function currentAgent(): Promise<{ email: string; agent: AgentRow } | null> {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session?.user.email) return null;
  const agent = await getAgent(session.user.email);
  if (!agent) return null;
  return { email: session.user.email, agent };
}

export async function requireAgent() {
  const current = await currentAgent();
  if (!current) redirect("/admin/login");
  return current;
}

export async function requireOwner() {
  const current = await requireAgent();
  if (current.agent.role !== "owner") redirect("/admin");
  return current;
}
