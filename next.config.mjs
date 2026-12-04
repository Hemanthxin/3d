/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // the first version of the ride was a standalone file; keep shared links working
  redirects: async () => [{ source: '/ride.html', destination: '/ride', permanent: false }],
};

export default nextConfig;
