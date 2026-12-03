// The Worker entry point. The runtime allows only the default export here.
import { allowedOrigin, handle, reply, type Env } from "./app.ts";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      return await handle(request, env);
    } catch (error) {
      console.error("request failed:", error instanceof Error ? error.message : "unknown error");
      const origin = request.headers.get("Origin");
      return reply({ error: "internal error" }, 500,
        origin && allowedOrigin(origin, env) ? { "Access-Control-Allow-Origin": origin } : {});
    }
  },
};
