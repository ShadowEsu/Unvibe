import { llmsFullTxt } from "@/lib/llmsText";

// Route files may export only Next's route fields (the API build failed on one that didn't, #152).
export const dynamic = "force-static";
export const revalidate = 300;

export async function GET(): Promise<Response> {
  return new Response(await llmsFullTxt(), { headers: { "content-type": "text/plain; charset=utf-8" } });
}
