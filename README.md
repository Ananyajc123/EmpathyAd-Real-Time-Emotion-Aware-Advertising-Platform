# EmpathyAd

**Real-time emotion-aware advertising platform powered by AI**

TeXpedition 2026 | Epsilon × PES University  
Theme 01: AI-Powered Hyper-Personalization at Scale

---

## Overview

EmpathyAd is a full-stack web application that detects customer emotional state from text, voice, and behavioral signals, then generates personalized ad content through Claude AI. The system adapts both creative messaging and delivery channels based on real-time emotional analysis.

### Key Features

- **Multi-modal emotion detection** - Analyzes text sentiment, voice input (Web Speech API), and mouse behavior patterns
- **AI-powered ad generation** - Claude Sonnet 4.6 generates creative content matched to emotional state
- **Dynamic channel routing** - Selects optimal delivery channel (chat, email, push, SMS) based on emotion
- **Predictive trajectory** - Forecasts emotional state changes 30 seconds ahead
- **Explainable AI** - Interactive chat to understand system reasoning
- **ROI calculator** - Visualizes business impact with revenue projections

### Technical Stack

**Backend:**
- Node.js + Express
- Anthropic Claude API (official SDK)
- CORS and rate limiting configured

**Frontend:**
- Vanilla JavaScript (no framework dependencies)
- Web Speech API for voice input
- Canvas API for heatmap visualization
- Modern CSS with 3D animations

---

## Setup

### Prerequisites

- Node.js 18 or higher
- npm (comes with Node.js)

### Installation

1. **Install dependencies**
```bash
npm install
```

2. **Configure API key** (optional)

Copy the example environment file:
```bash
cp .env.example .env
```

Edit `.env` and add your Anthropic API key:
```
ANTHROPIC_API_KEY=sk-ant-your-key-here
```

Get a key from: https://console.anthropic.com

> **Note:** The application works in fallback mode without an API key using pre-built responses.

3. **Start the server**
```bash
npm start
```

4. **Open the application**

Visit http://localhost:3000 in your browser

---

## Project Structure

```
empathyad/
├── server.js              # Express server entry point
├── package.json           # Dependencies and scripts
├── .env.example           # Environment configuration template
├── routes/
│   ├── analyze.js        # POST /api/analyze - emotion detection & ad generation
│   └── chat.js           # POST /api/chat - explainable AI interface
└── public/               # Frontend assets
    ├── index.html        # Main application UI
    ├── style.css         # Styles with 3D effects and animations
    └── app.js            # Client-side logic (voice, heatmap, predictions)
```

---

## API Reference

### POST /api/analyze

Analyzes emotional state and generates matched ad creative.

**Request:**
```json
{
  "text": "This is ridiculous! My order hasn't arrived.",
  "channels": ["email", "push", "chat", "sms"]
}
```

**Response:**
```json
{
  "success": true,
  "latency": 342,
  "usedClaude": true,
  "emotion": {
    "dominant": "frustrated",
    "label": "😤 Frustrated",
    "scores": {
      "frustrated": 78,
      "excited": 4,
      "satisfied": 3,
      "urgent": 12,
      "confused": 2,
      "neutral": 1
    },
    "confidence": 91
  },
  "ad": {
    "headline": "We hear you — let's fix this right now",
    "body": "We're truly sorry this happened. A dedicated support agent is standing by.",
    "cta": "Talk to a Real Person →",
    "reasoning": "Frustrated customers need empathy first, solution second.",
    "channel": "💬 Live Chat",
    "ctrLift": "+73%",
    "badge": "🔴 Recovery Mode",
    "channelReason": "→ Routing to Live Chat (empathy response required)"
  }
}
```

### POST /api/chat

Provides explanations for system decisions.

**Request:**
```json
{
  "message": "Why did you choose this headline?",
  "history": [],
  "context": { /* last analysis result */ }
}
```

**Response:**
```json
{
  "success": true,
  "reply": "I chose this headline because the customer's message showed high frustration..."
}
```

### GET /api/health

Server health check.

**Response:**
```json
{
  "status": "ok",
  "apiKeyConfigured": true,
  "model": "claude-sonnet-4-6",
  "timestamp": "2026-06-17T10:30:45.123Z"
}
```

---

## Features

### Emotion Detection

The system classifies customer messages into 6 emotional states:

- **Frustrated** - Routes to Live Chat for recovery
- **Excited** - Routes to Push Notification to amplify momentum  
- **Satisfied** - Routes to Email for nurture
- **Urgent** - Routes to SMS for immediate attention
- **Confused** - Routes to In-App Banner for guidance
- **Neutral** - Routes to Display Banner for awareness

### Multi-Modal Input

1. **Text Analysis** - Keyword-based scoring with Claude reasoning
2. **Voice Input** - Browser Web Speech API for transcription (Chrome/Edge only)
3. **Mouse Behavior** - Canvas heatmap shows frustration patterns from erratic movement

### Predictive Analytics

- Analyzes sentiment timeline to detect emotional escalation
- Forecasts next emotional state 30 seconds ahead
- Enables proactive intervention before customer churn

### Explainable AI

- Interactive chat interface powered by Claude
- Ask "Why did you choose this creative?" to get reasoning
- Full transparency in decision-making process

### Business Metrics

- **ROI Calculator** - Input impressions, CTR, and AOV to project revenue impact
- **Live Charts** - Visual comparison of baseline vs EmpathyAd performance
- **Session Timeline** - Tracks emotional journey across customer session

---

## Usage

### Basic Demo

1. Click any **Quick Scenario** button (Frustrated, Excited, etc.)
2. Click **"Analyze Emotion + Generate Ad"**
3. View results:
   - Emotion meters show classification scores
   - Ad creative displays headline, body, and CTA
   - Channel routing shows optimal delivery method
   - CTR lift shows expected performance improvement

### Voice Input Demo

1. Click the **"🎤 Voice"** tab
2. Click **"Start Voice Input"**
3. Speak your message
4. Click **"Analyze Emotion + Generate Ad"**

> **Note:** Voice input requires Chrome or Edge browser and microphone permissions.

### Mouse Behavior Demo

1. Click the **"🖱️ Behavior"** tab
2. Move your mouse around the screen (erratic = frustrated, smooth = calm)
3. Watch the heatmap and trajectory prediction update

### AI Explanation Demo

1. After running an analysis, click the **"AI Explain"** tab
2. Ask questions like "Why did you choose this headline?"
3. Claude will explain the reasoning behind the decision

---

## Configuration

### Environment Variables

Create a `.env` file with:

```
ANTHROPIC_API_KEY=sk-ant-your-key-here
PORT=3000
```

### API Key Modes

**With API Key:**
- Every ad is generated fresh by Claude AI
- Full reasoning explanations available
- Chat interface fully functional

**Without API Key (Fallback Mode):**
- Uses pre-built ad responses for each emotion
- Demo still fully functional for presentations
- Chat interface shows configuration message

---

## Architecture

### Emotion Classification

1. Client sends text to `/api/analyze`
2. Server runs keyword-based scoring (6 emotion dimensions)
3. Confidence score calculated based on signal strength
4. Dominant emotion selected for creative generation

### Ad Generation

1. Emotion data passed to Claude with context
2. Claude generates headline, body, CTA, and reasoning
3. Channel router selects optimal delivery surface
4. Expected CTR lift calculated based on emotion type
5. Complete response returned to client (<500ms)

### Channel Routing Logic

```
Frustrated → Live Chat (recovery needed)
Excited    → Push Notification (amplify momentum)
Satisfied  → Email (relationship nurture)
Urgent     → SMS (immediate attention)
Confused   → Banner (gentle guidance)
Neutral    → Display (awareness)
```

---

## Privacy & Compliance

- **No PII collection** - Only session text analyzed
- **No voice storage** - Transcriptions only, recordings deleted
- **Session-scoped** - No cross-session tracking
- **GDPR compliant** - User consent for emotion analysis
- **Transparent** - Full explanation of decisions available

---

## Troubleshooting

### Server won't start

Check Node.js version (must be 18+):
```bash
node --version
```

Reinstall dependencies:
```bash
rm -rf node_modules package-lock.json
npm install
```

### Port already in use

Change port in `.env`:
```
PORT=4000
```

### API key not working

1. Verify key format: `sk-ant-...`
2. Check `.env` file exists in project root
3. Restart server after editing `.env`

### Voice input not working

- Requires Chrome or Edge browser
- Check microphone permissions in browser settings
- Must use localhost or HTTPS (security requirement)

---

## Dependencies

### Production
- `@anthropic-ai/sdk` - Official Claude API client
- `express` - Web framework
- `cors` - Cross-origin resource sharing
- `dotenv` - Environment configuration
- `express-rate-limit` - API rate limiting

### Development
- `nodemon` - Auto-restart on file changes

---

## Development

Run in development mode with auto-reload:
```bash
npm run dev
```

The server will restart automatically when you edit files.

---

## License

Built for TeXpedition 2026 hackathon.

---

## Contact

For questions about this project, please refer to the hackathon submission materials.
