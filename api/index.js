// Vercel serverless entry point. The Express app is a plain (req, res)
// handler, so it can be re-exported directly. All API routes keep their
// original `/api/...` paths thanks to the rewrite in vercel.json.
import app from '../server/app.js'

export default app
