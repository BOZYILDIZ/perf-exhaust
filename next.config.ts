import type { NextConfig } from "next";

/**
 * Identifiant de la version déployée — figé dans le bundle au build, côté
 * navigateur ET côté serveur. L'appli admin installée sur l'iPhone compare
 * le sien à celui du serveur (/api/admin/version) pour proposer la mise à
 * jour (voir src/components/admin/simple/UpdateBanner.tsx).
 */
const APP_VERSION = (process.env.VERCEL_GIT_COMMIT_SHA || `local-${Date.now()}`).slice(0, 12);

const nextConfig: NextConfig = {
  env: { APP_VERSION },
  // Prisma + pg utilisent les APIs Node natives : à laisser hors bundle serveur
  serverExternalPackages: ["@prisma/client", "@prisma/adapter-pg", "pg"],
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.public.blob.vercel-storage.com" },
      { protocol: "https", hostname: "perfexhaust.fr" },
      { protocol: "https", hostname: "graph.instagram.com" },
      { protocol: "https", hostname: "**.fbcdn.net" },
      { protocol: "https", hostname: "open.tiktokapis.com" },
    ],
  },
  async headers() {
    return [
      {
        source: "/api/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default nextConfig;
