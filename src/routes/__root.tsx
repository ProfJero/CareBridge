import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { AuthProvider } from "@/lib/auth/provider";
import { SessionProvider } from "@/lib/session";
import { AppHead } from "@/components/install-app";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import appCss from "../styles.css?url";

/** Google Search Console "HTML tag" code (optional; DNS verification needs no code change). */
const GOOGLE_VERIFICATION = (import.meta.env.VITE_GOOGLE_SITE_VERIFICATION as string | undefined)?.trim();

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "JonnyBee Son and Daughter — Home Care & Online Shop, Assin Foso" },
      { name: "theme-color", content: "#0b1f8f" },
      {
        name: "description",
        content: "JonnyBee Son and Daughter, Assin Foso, Ghana: home care for your loved ones and an online shop with local sellers, free delivery and Mobile Money or cash on delivery.",
      },
      ...(GOOGLE_VERIFICATION ? [{ name: "google-site-verification", content: GOOGLE_VERIFICATION }] : []),
    ],
    links: [
      { rel: "icon", type: "image/png", href: "/brand/favicon-64.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700;800&family=Nunito+Sans:opsz,wght@6..12,400;6..12,600;6..12,700&display=optional",
      },
      { rel: "stylesheet", href: appCss },
    ],
  }),
  component: RootDocument,
});

function RootDocument() {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: 1 } } }),
  );
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
        <AppHead />
      </head>
      <body>
        <PreviewHostBridge />
        <AuthProvider>
          <QueryClientProvider client={queryClient}>
            <SessionProvider>
              <Outlet />
              <Toaster position="top-center" richColors closeButton />
            </SessionProvider>
          </QueryClientProvider>
        </AuthProvider>
        <Scripts />
      </body>
    </html>
  );
}
