import { redirect } from "next/navigation";
import { getSuperSession } from "@/lib/auth/super-server";
import { adminMessages as t } from "@/lib/i18n/admin-messages";
import { LoginForm } from "./LoginForm";

export default async function SuperLoginPage() {
  if (await getSuperSession()) redirect("/super");
  return (
    <main>
      <h1>{t.superLogin.title}</h1>
      <LoginForm t={t.superLogin} />
    </main>
  );
}
