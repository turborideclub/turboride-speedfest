import path from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingRoot: __dirname,
  images: { unoptimized: true },
  experimental: {
    serverActions: {
      allowedOrigins: ["speedfest.turboridesupercars.com", "*.vercel.app", "localhost:3000"],
    },
  },
}

export default nextConfig
