# Drive Thru AI

A production-ready Next.js 14 (App Router) demo of an AI-powered drive-thru voice ordering lane. Speak your order in natural English and a built-in NLP parser builds the cart, asks for missing details (e.g. fries size), totals it up, and routes you to a confirmation page with an order number — all in the browser, with no backend.

## Tech Stack

- **Next.js 14** (App Router, React 18, TypeScript strict mode)
- **Tailwind CSS** for styling
- **Web Speech API** — `SpeechRecognition` (input) + `speechSynthesis` (TTS reply)
- **No backend, no database, no external APIs**

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

> **Browser support.** Speech recognition only works in Chromium-based browsers (Chrome, Edge, Brave, Arc). The app gracefully falls back to a "not supported" notice elsewhere — you can still build orders, just without voice.

## Scripts

| Command         | Description                          |
| --------------- | ------------------------------------ |
| `npm run dev`   | Start the dev server on port 3000.   |
| `npm run build` | Production build (type-checks too).  |
| `npm start`     | Start the production server.         |
| `npm run lint`  | Run Next.js's ESLint configuration.  |

## Project Structure

```
drive-thru-ai/
├── app/
│   ├── layout.tsx           Root layout + metadata
│   ├── globals.css          Tailwind layers + keyframes
│   ├── page.tsx             Landing / welcome screen
│   ├── order/page.tsx       Voice ordering screen
│   └── payment/page.tsx     Order confirmation screen
├── lib/
│   ├── menu.ts              Static menu, types, helpers
│   └── orderEngine.ts       NLP parser + order logic
├── package.json
├── tsconfig.json
├── tailwind.config.js
├── postcss.config.js
├── next.config.js
└── next-env.d.ts
```

## Menu

| Item       | Sizes              | Price                          |
| ---------- | ------------------ | ------------------------------ |
| Burger     | —                  | ₹120                           |
| Apple Pie  | —                  | ₹90                            |
| Fries      | small / medium / large | ₹80 / ₹110 / ₹140          |
| Coke       | small / medium / large | ₹70 / ₹95 / ₹120           |
| Coffee     | small / medium / large | ₹90 / ₹120 / ₹150          |

## Sample Conversation

```
AI:   Welcome to Drive Thru AI. Please place your order.
User: One burger and medium fries
AI:   Got it. one burger and one medium fries added. Anything else?
User: Large coffee
AI:   Got it. one large coffee added. Anything else?
User: Confirm
AI:   Thank you. Your order number is A123. Please drive ahead.
      → routes to /payment
```

The parser also handles aliases (`hamburger` → burger, `cola` → coke), number words (`a`, `an`, `two`, `three`), size synonyms (`regular` → medium, `big` → large), confirmation phrases (`done`, `that's all`, `checkout`), and cancellation (`cancel`, `start over`).

## How the Voice Loop Works

1. User taps **Start Voice**. The AI greets them via `speechSynthesis`.
2. Once speaking finishes, `SpeechRecognition` (`continuous=false`, `interimResults=false`, `lang='en-US'`) starts listening.
3. The `onresult` callback feeds the transcript to `parseInput()` from `lib/orderEngine.ts`.
4. The reply is appended to the chat panel and spoken back via TTS.
5. After TTS `onend`, recognition auto-restarts — the loop continues until the user confirms or stops.

Refs (`cartRef`, `pendingRef`, `voiceActiveRef`, `isProcessingRef`, `isSpeakingRef`) protect the loop from stale closures and overlapping recognition/synthesis events. Errors like `no-speech`, `aborted`, and `not-allowed` are handled without breaking the loop.

## License

MIT
