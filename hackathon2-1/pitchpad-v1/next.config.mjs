/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: {
      allowedOrigins: [
        'localhost:3000',
        '*.vercel.app',
      ],
    },
  },
  images: {
    // The app uses plain <img>, so the image optimizer stays off.
    unoptimized: true,
  },
}

export default nextConfig
