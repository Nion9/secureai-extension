// popup.js — SecureAI Extension UI Logic

let currentReport = null;

// ── INIT ──────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  const apiKey = await getApiKey();

  if (!apiKey) {
    showView('setupView');
  } else {
    showView('scanView');
    loadCurrentUrl();
  }

  bindEvents();
});

function bindEvents() {
  // Setup
  document.getElementById('saveKeyBtn').addEventListener('click', handleSaveKey);
  document.getElementById('apiKeyInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') handleSaveKey();
  });

  // Scan
  document.getElementById('scanBtn').addEventListener('click', handleScan);

  // Results
  document.getElementById('rescanBtn').addEventListener('click', handleScan);
  document.getElementById('copyReportBtn').addEventListener('click', handleCopyReport);

  // Settings
  document.getElementById('settingsBtn').addEventListener('click', handleOpenSettings);
  document.getElementById('backBtn').addEventListener('click', () => {
    const apiKey = getApiKey().then(k => {
      showView(k ? 'scanView' : 'setupView');
    });
  });
  document.getElementById('updateKeyBtn').addEventListener('click', handleUpdateKey);
}

// ── VIEW MANAGEMENT ─────────────────────────────────
function showView(viewId) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById(viewId).classList.add('active');
}

// ── API KEY ──────────────────────────────────────────
async function getApiKey() {
  return new Promise(resolve => {
    chrome.runtime.sendMessage({ action: 'getApiKey' }, res => {
      resolve(res?.apiKey || '');
    });
  });
}

async function handleSaveKey() {
  const input = document.getElementById('apiKeyInput');
  const key = input.value.trim();
  if (!key || !key.startsWith('sk-ant-')) {
    input.style.borderColor = 'var(--critical)';
    setTimeout(() => input.style.borderColor = '', 1500);
    return;
  }
  await new Promise(resolve => {
    chrome.runtime.sendMessage({ action: 'saveApiKey', apiKey: key }, resolve);
  });
  showView('scanView');
  loadCurrentUrl();
}

async function handleUpdateKey() {
  const input = document.getElementById('updateKeyInput');
  const key = input.value.trim();
  if (!key || !key.startsWith('sk-ant-')) {
    input.style.borderColor = 'var(--critical)';
    setTimeout(() => input.style.borderColor = '', 1500);
    return;
  }
  await new Promise(resolve => {
    chrome.runtime.sendMessage({ action: 'saveApiKey', apiKey: key }, resolve);
  });
  showView('scanView');
  loadCurrentUrl();
}

// ── URL ───────────────────────────────────────────────
async function loadCurrentUrl() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const urlEl = document.getElementById('currentUrl');
  if (tab?.url) {
    urlEl.textContent = tab.url.length > 55 ? tab.url.substring(0, 55) + '…' : tab.url;
  } else {
    urlEl.textContent = 'Unable to detect URL';
  }
}

// ── SCAN ─────────────────────────────────────────────
async function handleScan() {
  showView('loadingView');

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error('No active tab found');

    // Extract page data via content script
    const pageData = await new Promise((resolve, reject) => {
      chrome.tabs.sendMessage(tab.id, { action: 'extractPageData' }, res => {
        if (chrome.runtime.lastError) {
          // Try injecting content script if not loaded
          chrome.scripting.executeScript(
            { target: { tabId: tab.id }, files: ['content.js'] },
            () => {
              setTimeout(() => {
                chrome.tabs.sendMessage(tab.id, { action: 'extractPageData' }, res2 => {
                  if (res2?.success) resolve(res2.data);
                  else reject(new Error('Could not analyze this page'));
                });
              }, 500);
            }
          );
        } else if (res?.success) {
          resolve(res.data);
        } else {
          reject(new Error(res?.error || 'Page extraction failed'));
        }
      });
    });

    // Get API key
    const apiKey = await getApiKey();
    if (!apiKey) throw new Error('API key not found. Please go to settings.');

    // Send to AI
    const result = await new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(
        { action: 'analyzeWithAI', pageData, apiKey },
        res => {
          if (res?.success) resolve(res.result);
          else reject(new Error(res?.error || 'AI analysis failed'));
        }
      );
    });

    currentReport = { result, url: pageData.url, timestamp: new Date().toISOString() };
    renderResults(result);
    showView('resultsView');

  } catch (err) {
    showView('resultsView');
    renderError(err.message);
  }
}

// ── RENDER RESULTS ───────────────────────────────────
function renderResults(r) {
  // Hide error
  document.getElementById('errorBox').style.display = 'none';

  // Risk banner
  const banner = document.getElementById('riskBanner');
  banner.className = `risk-banner risk-${r.riskLevel}`;
  document.getElementById('riskScore').textContent = r.riskScore;
  document.getElementById('riskLevel').textContent = r.riskLevel;
  document.getElementById('riskVerdict').textContent = r.verdict || '';

  // Summary
  document.getElementById('summaryText').textContent = r.summary || '';
  document.getElementById('summarySection').style.display = '';

  // Threats
  if (r.threats?.length) {
    document.getElementById('threatsSection').style.display = '';
    document.getElementById('threatsList').innerHTML = r.threats.map(t => `
      <div class="threat-item">
        <span class="threat-badge badge-${t.severity}">${t.severity}</span>
        <div class="threat-info">
          <div class="threat-type">${escHtml(t.type)}</div>
          <div class="threat-desc">${escHtml(t.description)}</div>
        </div>
      </div>
    `).join('');
  } else {
    document.getElementById('threatsSection').style.display = 'none';
  }

  // Positives
  if (r.positives?.length) {
    document.getElementById('positivesSection').style.display = '';
    document.getElementById('positivesList').innerHTML = r.positives.map(p => `
      <div class="positive-item"><span class="icon">✓</span><span>${escHtml(p)}</span></div>
    `).join('');
  } else {
    document.getElementById('positivesSection').style.display = 'none';
  }

  // Recommendations
  if (r.recommendations?.length) {
    document.getElementById('recsSection').style.display = '';
    document.getElementById('recsList').innerHTML = r.recommendations.map(rec => `
      <div class="rec-item"><span class="icon">→</span><span>${escHtml(rec)}</span></div>
    `).join('');
  } else {
    document.getElementById('recsSection').style.display = 'none';
  }
}

function renderError(message) {
  document.getElementById('riskBanner').className = 'risk-banner risk-CRITICAL';
  document.getElementById('riskScore').textContent = '!';
  document.getElementById('riskLevel').textContent = 'ERROR';
  document.getElementById('riskVerdict').textContent = 'Scan failed';
  document.getElementById('summarySection').style.display = 'none';
  document.getElementById('threatsSection').style.display = 'none';
  document.getElementById('positivesSection').style.display = 'none';
  document.getElementById('recsSection').style.display = 'none';
  const errBox = document.getElementById('errorBox');
  errBox.style.display = '';
  errBox.textContent = `Error: ${message}`;
}

// ── COPY REPORT ──────────────────────────────────────
function handleCopyReport() {
  if (!currentReport) return;
  const r = currentReport.result;
  const report = `
SecureAI Security Report
========================
URL: ${currentReport.url}
Scanned: ${new Date(currentReport.timestamp).toLocaleString()}
Risk Score: ${r.riskScore}/100 — ${r.riskLevel}
Verdict: ${r.verdict}

Summary:
${r.summary}

Threats Detected (${r.threats?.length || 0}):
${r.threats?.map(t => `• [${t.severity}] ${t.type}: ${t.description}`).join('\n') || 'None'}

Security Positives:
${r.positives?.map(p => `✓ ${p}`).join('\n') || 'None'}

Recommendations:
${r.recommendations?.map(rec => `→ ${rec}`).join('\n') || 'None'}

Powered by SecureAI + Claude API
`.trim();

  navigator.clipboard.writeText(report).then(() => {
    const btn = document.getElementById('copyReportBtn');
    const orig = btn.textContent;
    btn.textContent = '✓ COPIED!';
    setTimeout(() => btn.textContent = orig, 2000);
  });
}

// ── SETTINGS ─────────────────────────────────────────
async function handleOpenSettings() {
  showView('settingsView');
  const apiKey = await getApiKey();
  const display = document.getElementById('keyDisplay');
  if (apiKey) {
    display.textContent = apiKey.substring(0, 12) + '••••••••••••••••••••••••••••';
  } else {
    display.textContent = 'No key stored';
  }
}

// ── UTILS ─────────────────────────────────────────────
function escHtml(str) {
  return (str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
