/**
 * Upload ceiling shared by the client and the server.
 * Local dev defaults to 25 MB; the Vercel deployment sets
 * VITE_UPLOAD_MAX_MB=4 because serverless functions cap request bodies.
 */
export const UPLOAD_LIMIT_MB = Math.max(
  1,
  Math.min(100, Number(import.meta.env.VITE_UPLOAD_MAX_MB) || 25),
)

export const UPLOAD_LIMIT_BYTES = UPLOAD_LIMIT_MB * 1024 * 1024
