/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // We can add rewrites if we want to proxy api, but let's configure Axios to hit http://localhost:4000 directly.
};

module.exports = nextConfig;
