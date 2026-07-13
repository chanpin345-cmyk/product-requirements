import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  distDir: '/private/tmp/.next-rwa-admin',
  allowedDevOrigins: ['*.dev.coze.site', '127.0.0.1', 'localhost', '0.0.0.0'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*',
        pathname: '/**',
      },
    ],
  },
  devIndicators: false,
  rewrites: async () => [
    {
      source: '/@vite/client',
      destination: '/@vite/client.js',
    },
  ],
};

export default nextConfig;
