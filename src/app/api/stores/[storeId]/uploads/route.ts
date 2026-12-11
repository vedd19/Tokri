import { storeAccessForApi } from "@/lib/auth/access";
import { saveImage } from "@/lib/storage";

/** Menu photo / logo upload. Returns the URL to save on the item. */
export async function POST(request: Request, ctx: RouteContext<"/api/stores/[storeId]/uploads">) {
  const { storeId } = await ctx.params;
  const access = await storeAccessForApi(storeId, "menu");
  if (access instanceof Response) return access;
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Choose an image to upload." }, { status: 400 });
  try {
    return Response.json({ url: await saveImage(storeId, file) });
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 400 });
  }
}
