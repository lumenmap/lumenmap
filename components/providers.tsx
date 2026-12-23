"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useState } from "react";

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

export function PageLandmark({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  // Dashboard and embed routes supply their own main landmark.
  const Tag = path === "/" || path.startsWith("/s/") || path.startsWith("/embed/") ? "div" : "main";
  return <Tag className="min-h-screen">{children}</Tag>;
}
