/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // sharp is a native module, so load it from node_modules instead of bundling it.
  serverExternalPackages: ["sharp"],
};

export default nextConfig;
