import path from "node:path";
import type { NextConfig } from "next";

const workerBaseUrl = (
  process.env.CLOUDFLARE_WORKER_URL || "https://hscbt.hm2506.workers.dev"
).replace(/\/+$/, "");

const useCloudflarePaymentWorker =
  process.env.USE_CLOUDFLARE_PAYMENT_WORKER === "true";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.resolve(__dirname),
  serverExternalPackages: ["mongoose", "mongodb-memory-server", "tesseract.js", "pdfjs-dist"],
  images: { unoptimized: true },
  async rewrites() {
    const beforeFiles = [
      {
        source: "/api/worker-health",
        destination: `${workerBaseUrl}/api/health`,
      },
      ...(useCloudflarePaymentWorker
        ? [
            {
              source: "/api/create-order",
              destination: `${workerBaseUrl}/api/create-order`,
            },
            {
              source: "/api/verify-payment",
              destination: `${workerBaseUrl}/api/verify-payment`,
            },
          ]
        : []),
    ];
    return {
      beforeFiles,
      afterFiles: [],
      fallback: [],
    };
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
