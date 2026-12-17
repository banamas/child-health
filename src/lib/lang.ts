import "server-only";
import { cookies } from "next/headers";
import { LANG_COOKIE, dict, toLang } from "./i18n";

export async function getLang() {
  return toLang((await cookies()).get(LANG_COOKIE)?.value);
}

export async function getDict() {
  return dict(await getLang());
}
