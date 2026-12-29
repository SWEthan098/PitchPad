/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: {
      allowedOrigins: [
        'localhost:3000',
        'pitchpadapp.vercel.app',
        '*.vercel.app',
      ],
    },
  },
  images: {
    // The app uses plain <img>. Next 14 has unpatched critical advisories in the image optimizer,
    // so keep it off until the upgrade to a supported Next.js release.
    unoptimized: true,
  },
}

export default nextConfig
