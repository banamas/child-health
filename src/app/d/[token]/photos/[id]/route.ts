import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { DOCTOR_COOKIE, findAccessById, findAccessByToken, readPass } from "@/lib/doctor";
import { photoResponse, sizeOf } from "@/lib/photo-response";
import { REPORT_DAYS } from "@/lib/report";
import { addDays, dayKey, dayRange } from "@/lib/time";

// Фото для врача: только при открытом доступе и только из записей, попавших в отчёт.
export async function GET(request: Request, ctx: RouteContext<"/d/[token]/photos/[id]">) {
  const { token, id } = await ctx.params;
  const now = new Date();
  const access =
    token === "view"
      ? await (async () => {
          const passId = readPass((await cookies()).get(DOCTOR_COOKIE)?.value);
          return passId ? findAccessById(passId, now) : null;
        })()
      : await findAccessByToken(token, now);
  if (!access) return new Response("Not found", { status: 404 });
  const from = dayRange(addDays(dayKey(now), -(REPORT_DAYS - 1))).start;
  const photo = await db.photo.findFirst({
    where: { id, childId: access.childId, deletedAt: null, entry: { deletedAt: null, at: { gte: from } } },
  });
  if (!photo) return new Response("Not found", { status: 404 });
  return photoResponse(photo.storageKey, sizeOf(request.url));
}
