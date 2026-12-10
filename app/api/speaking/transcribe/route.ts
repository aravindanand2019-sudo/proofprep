// POST multipart { file, topicId }: transcribe an uploaded (or recorded) clip with P-TRANSCRIBE.
import { HttpError, withUser } from "@/lib/server/api";
import { transcribe } from "@/lib/server/speaking";

export async function POST(request: Request) {
  return withUser(async () => {
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "Attach an audio or video file.");
    const topicId = String(form?.get("topicId") ?? "");
    return { transcript: await transcribe(file, topicId) };
  });
}
