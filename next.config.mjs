/** @type {import('next').NextConfig} */
const nextConfig = {
  // Site entièrement statique : le rendu 3D et la détection des mains tournent dans le navigateur, aucun serveur Node n'est nécessaire.
  output: "export",
  reactStrictMode: true,
  images: { unoptimized: true },
  poweredByHeader: false,
};
export default nextConfig;
