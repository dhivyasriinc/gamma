import { Router } from 'express'
import { asyncHandler, rateLimit, requireAuth, sameOrigin } from '../lib/security.js'
import { many, nowIso, run, uid } from '../db.js'
import { mapChat } from '../lib/mappers.js'
import { llmAnswer, runAssistant, workspaceSummary } from '../lib/ai.js'

const router = Router()
router.use(requireAuth)

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const rows = await many(
      `SELECT * FROM (
         SELECT rowid AS seq, * FROM chat_messages WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 120
       ) ORDER BY created_at ASC, seq ASC`,
      req.user.id,
    )
    res.json({ messages: rows.map(mapChat) })
  }),
)

router.post(
  '/',
  sameOrigin,
  asyncHandler(async (req, res) => {
    const userId = req.user.id
    if (!rateLimit(`chat:${userId}`, 80, 60 * 1000)) {
      return res.status(429).json({ error: 'You are sending messages very fast — take a breath and try again.' })
    }
    const message = String(req.body?.message ?? '').trim().slice(0, 1000)
    if (!message) return res.status(400).json({ error: 'Type a message for Gamma.' })
    const localDate = /^\d{4}-\d{2}-\d{2}$/.test(req.body?.localDate) ? req.body.localDate : undefined

    const result = await runAssistant({ userId, message, localDate })
    let reply = result.reply
    let action = result.action

    if (!action && process.env.AI_LLM_ENABLED === 'true') {
      const ref = localDate ? new Date(`${localDate}T00:00:00`) : new Date()
      const enhanced = await llmAnswer(message, await workspaceSummary(userId, ref))
      if (enhanced) reply = enhanced
    }

    const stamp = nowIso()
    const userMessage = {
      id: uid(),
      user_id: userId,
      role: 'user',
      content: message,
      action: null,
      created_at: stamp,
    }
    const assistantMessage = {
      id: uid(),
      user_id: userId,
      role: 'assistant',
      content: reply,
      action: action ? JSON.stringify(action) : null,
      created_at: new Date(Date.now() + 1).toISOString(),
    }
    await run(
      'INSERT INTO chat_messages (id, user_id, role, content, action, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      userMessage.id,
      userId,
      'user',
      message,
      null,
      userMessage.created_at,
    )
    await run(
      'INSERT INTO chat_messages (id, user_id, role, content, action, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      assistantMessage.id,
      userId,
      'assistant',
      reply,
      assistantMessage.action,
      assistantMessage.created_at,
    )
    // Keep the transcript small and fast.
    await run(
      `DELETE FROM chat_messages WHERE user_id = ? AND id NOT IN (
         SELECT id FROM chat_messages WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 200
       )`,
      userId,
      userId,
    )

    res.status(201).json({
      reply,
      action,
      userMessage: mapChat(userMessage),
      assistantMessage: mapChat(assistantMessage),
    })
  }),
)

router.delete('/', sameOrigin, asyncHandler(async (req, res) => {
  await run('DELETE FROM chat_messages WHERE user_id = ?', req.user.id)
  res.json({ ok: true })
}))

export default router
