import { redirect } from "next/navigation";
import { getSuperSession } from "@/lib/auth/super-server";
import { requestMessages } from "@/lib/i18n/server";
import { LoginForm } from "./LoginForm";

export default async function SuperLoginPage() {
  if (await getSuperSession()) redirect("/super");
  const { t } = await requestMessages();
  return (
    <main>
      <h1>{t.superLogin.title}</h1>
      <LoginForm t={t.superLogin} />
    </main>
  );
}
