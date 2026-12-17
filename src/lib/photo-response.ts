import "server-only";
import { readPhoto } from "./photos";

// Ответ с картинкой. Кэш только в браузере этого пользователя.
export async function photoResponse(storageKey: string, size: "full" | "thumb") {
  const body = await readPhoto(storageKey, size);
  if (!body) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}

export const sizeOf = (url: string) => (new URL(url).searchParams.get("size") === "full" ? "full" : "thumb");
