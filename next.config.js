/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ['@e2b/code-interpreter', 'e2b'],
  },
};

module.exports = nextConfig;
