/** @type {import('next').NextConfig} */
// Profile photos live in Supabase Storage. Allowing that one folder lets next/image
// resize them and serve WebP/AVIF, instead of sending full-size uploads (up to 5 MB).
const photosPattern = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? [new URL(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/photos/**`)]
  : [];

const nextConfig = {
  images: {
    remotePatterns: photosPattern,
    formats: ["image/avif", "image/webp"],
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
