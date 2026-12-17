import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { photoResponse, sizeOf } from "@/lib/photo-response";

// Фото для семьи: только члены семьи этого ребёнка.
export async function GET(request: Request, ctx: RouteContext<"/api/photos/[id]">) {
  const { id } = await ctx.params;
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const photo = await db.photo.findFirst({
    where: { id, deletedAt: null, entry: { deletedAt: null }, child: { members: { some: { userId: user.id } } } },
  });
  if (!photo) return new Response("Not found", { status: 404 });
  return photoResponse(photo.storageKey, sizeOf(request.url));
}
