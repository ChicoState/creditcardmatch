import type { NextConfig } from 'next';

const config: NextConfig = {
  headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
        ],
      },
    ];
  },
  experimental: {
    serverActions: { bodySizeLimit: '3mb' },
    useTypeScriptCli: false,
    agentUpgrade: 'security',
  },
};

export default config;
