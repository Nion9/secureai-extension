# 🛡 SecureAI — AI-Powered Security Scanner Chrome Extension

> Analyze any webpage for security threats using Claude AI. Built as a portfolio project demonstrating Chrome Extension development, AI API integration, and cybersecurity knowledge.

![SecureAI Banner](https://img.shields.io/badge/Chrome-Extension-blue) ![Manifest](https://img.shields.io/badge/Manifest-v3-green) ![AI](https://img.shields.io/badge/Powered_by-Claude_API-purple)

---

## 🚀 Features

- **AI Security Analysis** — Claude analyzes each page and returns a structured threat report
- **Risk Scoring** — 0–100 risk score with SAFE / LOW / MEDIUM / HIGH / CRITICAL rating
- **Threat Detection** — Phishing patterns, insecure forms, suspicious links, hidden iframes, IP-based domains
- **Actionable Recommendations** — Plain-English advice for each threat found
- **Copy Report** — Export a full text security report to clipboard
- **Secure Key Storage** — API key stored locally using Chrome's `storage` API, never transmitted except to Anthropic

---

## 📦 Tech Stack

| Layer | Technology |
|---|---|
| Extension Framework | Chrome Manifest v3 |
| AI Model | Claude Sonnet (Anthropic API) |
| Frontend | Vanilla JS, HTML5, CSS3 |
| Data Extraction | Content Scripts |
| Background Logic | Service Worker |
| Storage | chrome.storage.local |

---

## 🔧 Installation (Development Mode)

1. **Clone this repo**
   ```bash
   git clone https://github.com/Nion9/secureai-extension
   cd secureai-extension
   ```

2. **Open Chrome Extensions**
   - Navigate to `chrome://extensions/`
   - Enable **Developer Mode** (top right toggle)

3. **Load Extension**
   - Click **"Load unpacked"**
   - Select the `secureai-extension` folder

4. **Configure API Key**
   - Click the SecureAI icon in your toolbar
   - Enter your Anthropic API key (`sk-ant-...`)
   - Get yours at [console.anthropic.com](https://console.anthropic.com)

5. **Run Your First Scan**
   - Navigate to any webpage
   - Click the SecureAI icon
   - Hit **"RUN SECURITY SCAN"**

---

## 🧠 How It Works

```
User clicks Scan
      ↓
content.js extracts page data:
  - URL, protocol, hostname
  - All forms (login/payment detection)
  - External links (phishing pattern check)
  - Iframes (hidden iframe detection)
  - External scripts
  - Domain flag analysis
      ↓
background.js sends structured prompt to Claude API
      ↓
Claude returns JSON: riskScore, threats[], positives[], recommendations[]
      ↓
popup.js renders the results with risk-level color coding
```

---

## 📊 What Gets Analyzed

| Check | Description |
|---|---|
| HTTPS enforcement | Is the connection encrypted? |
| Login forms over HTTP | Credentials submitted insecurely? |
| Payment form exposure | Credit card fields on suspicious pages? |
| Domain anomalies | IP addresses, excessive hyphens, long subdomains |
| Hidden iframes | Common phishing/clickjacking technique |
| External script count | Third-party script injection risk |
| Link analysis | Ratio of external vs internal links |
| Suspicious domain keywords | "secure-login", "verify-account" patterns |

---

## 🔐 Privacy & Security

- Your API key is stored **only in your browser** via `chrome.storage.local`
- Page data is sent to the **Anthropic API only** — nothing else
- No telemetry, no analytics, no data collection
- The extension requests minimal permissions: `activeTab`, `scripting`, `storage`

---

## 📁 Project Structure

```
secureai-extension/
├── manifest.json        # Chrome Extension Manifest v3
├── popup.html           # Extension UI
├── popup.js             # UI logic & state management
├── content.js           # Page data extraction (injected into tabs)
├── background.js        # Service worker — API calls, key storage
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md
```

---

## 🛠 Future Improvements

- [ ] VirusTotal API integration for URL reputation checks
- [ ] History log of scanned pages
- [ ] Auto-scan on page load (optional setting)
- [ ] Export report as PDF
- [ ] Domain WHOIS lookup integration
- [ ] Firefox compatibility (WebExtensions API)

---

## 👤 Author

**Nion** — [GitHub](https://github.com/Nion9) · [LinkedIn](https://linkedin.com/in/nion007)

Built as a portfolio project showcasing: Chrome Extension development (Manifest v3), LLM API integration, cybersecurity domain knowledge, and clean UI design.

---

## 📄 License

MIT License — free to use, modify, and distribute.
