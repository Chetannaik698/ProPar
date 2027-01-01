# ProPaar — Think Before You Send

ProPaar is an AI thinking partner that helps people think better before they send. It reviews prompts, emails, LinkedIn posts, and professional writing to surface missing context, hidden assumptions, and blind spots.

ProPaar automatically selects up to two [domain skills](backend/SKILLS.md) for each review. The extension shows the skills used above the final draft.

On ChatGPT, Claude, and Gemini, type or paste a prompt to reveal the ProPaar bar at the bottom center of the page. Click **Review prompt** or press **Alt+P** to open the review above the bar. Press **Esc** to close the review. Clearing the draft hides the bar. Gmail and LinkedIn keep their inline ProPaar icons.

## Accounts and credits

Standard accounts get 5 review credits per day, shared across all five platforms and all installations. The balance resets at midnight Pacific time (`America/Los_Angeles`) to match the Gemini quota. Unused credits expire. Each completed review or regeneration uses one credit for the day it started. Clarification questions and failed requests leave the balance unchanged.

The dashboard keeps review history, timestamps, platforms and scores across daily resets. The account record excludes prompt and answer text. In Settings, users can optionally let ProPaar use up to six recent messages from the currently open ChatGPT, Claude, or Gemini conversation during a review and learn recurring style tags. ProPaar sends the conversation for analysis without saving the text. It retains a few style tags from up to six completed reviews, and only recurring traits shape later prompts.

The website includes a Gemini-powered product help assistant. Signed-in users can send feedback from their dashboard. The private owner analytics page is available only to the verified Google account configured as the product owner.

Prompt reviews retrieve curated guides shipped in `backend/knowledge`, including a context-engineering guide based on current official OpenAI, Anthropic, and Gemini prompting documentation. ProPaar does not crawl every website or auto-sync the whole internet at runtime.

1. Configure the backend with a persistent MongoDB database, `JWT_SECRET`, an AI provider, `GOOGLE_CLIENT_ID` and `FRONTEND_URL`. Use `NODE_ENV=production` on HTTPS deployments. Keep backend secrets on the server.
2. Point the website's `NEXT_PUBLIC_API_URL` at the same API origin used by the extension. Match `NEXT_PUBLIC_GOOGLE_CLIENT_ID` to the backend Google client and register the website origin in Google OAuth. For local builds use `http://localhost:5000` for the API and `http://localhost:3000` for the website.
3. Build the extension with `VITE_WEBSITE_URL` set to the website origin if different from `https://propaar.netlify.app`. The local build defaults to `http://localhost:3000`. Use the same Chrome profile to sign in and install the extension. The worker uses the API's HttpOnly session cookie. If Chrome blocks cross-site cookies for the website and API, allow them for the ProPaar site or host the site and API on the same site.
4. Release the API and website with the new extension. The extension expects usage data in `GET /api/v1/auth/me`. Older extension versions do not send a session with review requests. Test the release with a separate account and check that the dashboard balance matches the Chrome popup.

The analysis endpoint requires a valid login cookie or bearer token, JSON and an optional UUID in `X-Request-Id`. Retries must keep the same ID. Requests with no session return 401. An exhausted account returns 403 with code `CREDITS_EXHAUSTED`.

## 🌐 Live Production Links

- **Web App (ProParUI)**: [https://propaar.netlify.app](https://propaar.netlify.app)
- **Backend API**: [https://propar-backend.onrender.com](https://propar-backend.onrender.com)
- **GitHub Repository**: [https://github.com/Chetannaik698/ProPar](https://github.com/Chetannaik698/ProPar.git)

---

## 📁 Repository Structure

```text
propar/
├── backend/                 # Express + TypeScript API server (deployed on Render)
├── extension/               # Manifest V3 Chrome Extension (ChatGPT, Claude, Gemini, LinkedIn, Gmail)
├── ProParUI/                # Next.js 15 Web Application (deployed on Netlify)
├── netlify.toml             # Netlify deployment configuration
└── README.md
```

---

## 🚀 Local Development

### Prerequisites
- Node.js 20 LTS or newer
- pnpm 10 or newer

### Setup & Run
```bash
# Install dependencies across all monorepo packages
pnpm install

# Run backend locally
cd backend && npm run dev

# Run Chrome extension dev mode
cd extension && npm run dev

# Run Web UI locally
cd ProParUI && npm run dev
```

---

## 📦 Building Extension for Chrome

```bash
cd extension
npm run build
```
Load the unpacked extension in Chrome:
1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select `extension/dist` from the build you just ran.

To review drafts with a local backend on port 5000, run `npm run build:local` in `extension` and load `extension/dist-local` instead. Set `VITE_API_URL` to the full analysis endpoint if your backend uses a different URL.

ProPaar reviews drafts on ChatGPT, Claude, Gemini, Gmail, and LinkedIn. Run `pnpm --dir extension test` for the browser composer fixtures and `pnpm --dir backend test` for platform routing, knowledge retrieval, and the analysis API with a fixture provider.
