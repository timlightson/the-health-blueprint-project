/** @type {import('next').NextConfig} */
const nextConfig = {
  // Lets a homepage card grow into its lab's header during navigation.
  experimental: { viewTransition: true },
  images: {
    unoptimized: true,
  },
  async redirects() {
    return [
      // The link-in-bio page moved; keep the old URL working.
      { source: '/start', destination: '/links', permanent: false },
    ]
  },
}

export default nextConfig
