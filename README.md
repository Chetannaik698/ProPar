# ProPaar — Context for your drafts

ProPaar helps you find missing details and add your own context to drafts in ChatGPT, Claude, Gemini, Gmail, and LinkedIn. Open the ProPaar icon beside the composer, enter your details, and select **Add to draft**. Select **Find missing context** for optional questions about the draft.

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

The repository includes [propaar-extension.zip](propaar-extension.zip), which you can extract and load as an unpacked extension.

```bash
cd extension
npm run build
```
Load the unpacked extension in Chrome:
1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select `extension/dist` from the build you just ran.

To check for missing context with a local backend on port 5000, run `npm run build:local` in `extension` and load `extension/dist-local` instead. Set `VITE_API_URL` to the full analysis endpoint if your backend uses a different URL. Context checks use the sibling `/context` route.

Run `pnpm --dir extension test` for the browser composer fixtures and `pnpm --dir backend test` for platform routing, knowledge retrieval, and the context API with a fixture provider.
