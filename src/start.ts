import { createCsrfMiddleware, createMiddleware, createStart } from "@tanstack/react-start";

/** The main address. Old and alternate addresses forward here, keeping the page path. */
const CANONICAL_HOST = "jonnybee.org";
const MOVED_HOSTS = new Set(["jonnybee.pages.dev", "www.jonnybee.org"]);

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
};

const canonicalHost = createMiddleware().server(async ({ request, next }) => {
  const url = new URL(request.url);
  if (MOVED_HOSTS.has(url.hostname)) {
    url.hostname = CANONICAL_HOST;
    url.protocol = "https:";
    url.port = "";
    return new Response(null, { status: 301, headers: { Location: url.toString() } });
  }
  const result = await next();
  try {
    const headers = result.response.headers;
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value);
    if (url.hostname === CANONICAL_HOST) headers.set("Strict-Transport-Security", "max-age=31536000");
  } catch {
    // Some responses (e.g. streamed passthroughs) have immutable headers; skip them.
  }
  return result;
});

// Keep TanStack Start's built-in CSRF protection for server functions.
const csrf = createCsrfMiddleware({ filter: (ctx) => ctx.handlerType === "serverFn" });

export const startInstance = createStart(() => ({
  requestMiddleware: [canonicalHost, csrf],
}));
