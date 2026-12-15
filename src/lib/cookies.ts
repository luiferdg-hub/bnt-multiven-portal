import { cookies } from "next/headers";
import { parseLang, type Lang } from "./i18n";

export async function currentLang(): Promise<Lang> {
  const jar = await cookies();
  return parseLang(jar.get("lang")?.value);
}
