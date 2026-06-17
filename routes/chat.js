const express = require('express');
const router = express.Router();
const Anthropic = require('@anthropic-ai/sdk');

// ── POST /api/chat ──────────────────────────────────────
// Body: { message: string, history: [{role,content}], context: { text, emotion, ad } }
router.post('/', async (req, res) => {
  const { message, history, context } = req.body;

  if (!message || typeof message !== 'string' || message.trim().length === 0) {
    return res.status(400).json({ error: 'message is required' });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey || apiKey === 'sk-ant-your-key-here') {
    return res.json({
      success: true,
      reply: "Claude API key isn't configured yet, so I can't reason about this live. Add your ANTHROPIC_API_KEY to the .env file to unlock the AI Explain feature — then I'll walk you through exactly why each creative was chosen."
    });
  }

  try {
    const client = new Anthropic({ apiKey });

    let contextBlock = 'No analysis has been run yet in this session.';
    if (context && context.text) {
      contextBlock = `Latest analysis run by the user:
- Customer message: "${context.text}"
- Detected emotion: ${context.emotion?.label || 'unknown'} (${context.emotion?.confidence || '?'}% confidence)
- Emotion scores: ${context.emotion?.scores ? Object.entries(context.emotion.scores).map(([k, v]) => `${k}: ${v}%`).join(', ') : 'n/a'}
- Generated headline: "${context.ad?.headline || 'n/a'}"
- Generated body: "${context.ad?.body || 'n/a'}"
- CTA: "${context.ad?.cta || 'n/a'}"
- Routed channel: ${context.ad?.channel || 'n/a'}
- Expected CTR lift: ${context.ad?.ctrLift || 'n/a'}`;
    }

    const systemPrompt = `You are EmpathyAd's AI assistant, explaining the system to marketers and hackathon judges.
You explain ad creative decisions, emotion classification logic, channel routing choices, and the EmpathyAd architecture.
Be concise, sharp, and impressive — like a senior growth marketer who deeply understands behavioral psychology.
Max 3-4 sentences per reply unless the user explicitly asks for more detail.

${contextBlock}`;

    const messages = Array.isArray(history) ? [...history] : [];
    messages.push({ role: 'user', content: message.trim() });

    const result = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 500,
      system: systemPrompt,
      messages
    });

    const reply = result.content.filter(b => b.type === 'text').map(b => b.text).join('');
    return res.json({ success: true, reply });
  } catch (err) {
    console.error('Chat error:', err.message);
    return res.status(500).json({
      success: false,
      reply: "I hit an error reaching Claude just now. Check your API key and network, then try again."
    });
  }
});

module.exports = router;
