/** @type {import('next').NextConfig} */
const nextConfig = {
  // Disable strict mode in development for better mobile compatibility
  reactStrictMode: false,
  
  // Allow network access for mobile devices
  allowedDevOrigins: ['192.168.86.37', '192.168.86.38', '192.168.86.39'],
  
  // Set output file tracing root to silence workspace warning
  outputFileTracingRoot: __dirname,
  
  
  // Ensure proper CORS handling
  async headers() {
    return [
      {
        // Apply headers to all routes
        source: '/(.*)',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'Permissions-Policy',
            value: 'microphone=(self)',
          },
        ],
      },
    ]
  },
}

module.exports = nextConfig