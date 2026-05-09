import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  experimental: {
    // React Compiler desativado (experimental, instável)
    reactCompiler: false,
  },
  images: {
    remotePatterns: [
      { hostname: "lh3.googleusercontent.com" }, // Google avatars
    ],
  },
}

export default nextConfig
