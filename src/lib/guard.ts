import "server-only";
import { redirect } from "next/navigation";
import { getCurrentUser } from "./auth";

// Для страниц: без входа — на вход, без согласия — на экран согласия.
export async function requireUser(next?: string) {
  const user = await getCurrentUser();
  if (!user) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  if (!user.consentAt) redirect(next ? `/consent?next=${encodeURIComponent(next)}` : "/consent");
  return user;
}
