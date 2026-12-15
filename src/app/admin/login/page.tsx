import { Suspense } from "react";
import { LoginForm } from "@/components/login-form";

export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<p>Loading…</p>}>
      <LoginForm />
    </Suspense>
  );
}
