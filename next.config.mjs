/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // sharp is a native module, so load it from node_modules instead of bundling it.
  serverExternalPackages: ["sharp"],
  images: {
    // Only our own store, so nobody else can spend the resizing quota. The files never change, so keep resized copies for a year.
    remotePatterns: [{ protocol: "https", hostname: "godsd34rntotjus8.public.blob.vercel-storage.com", pathname: "/images/**", search: "" }],
    minimumCacheTTL: 31_536_000,
    deviceSizes: [640, 828, 1200, 1920],
    imageSizes: [256, 384],
  },
};

export default nextConfig;
