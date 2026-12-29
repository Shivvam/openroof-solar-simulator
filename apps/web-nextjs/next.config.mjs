/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: [
    "@india-solar/engine",
    "@india-solar/proposal-pdf",
    "@india-solar/seo-gates",
  ],
};
export default nextConfig;
