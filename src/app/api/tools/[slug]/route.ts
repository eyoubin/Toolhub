import { guardToolApiRequest } from "@/lib/tool-api-guard";
import { hasToolApiHandler, toolApiHandlers } from "@/tools/server";

type RouteContext = { params: Promise<{ slug: string }> };

async function dispatch(req: Request, ctx: RouteContext): Promise<Response> {
  return guardToolApiRequest(req, async (guardedRequest) => {
    const { slug } = await ctx.params;
    if (!hasToolApiHandler(slug)) {
      return Response.json(
        { error: "This tool does not expose an API endpoint." },
        { status: 404 },
      );
    }
    return toolApiHandlers[slug](guardedRequest);
  });
}

export const POST = dispatch;
