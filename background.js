// background.js — Service worker for SecureAI extension

const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'analyzeWithAI') {
    analyzePageSecurity(request.pageData, request.apiKey)
      .then(result => sendResponse({ success: true, result }))
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true; // Keep channel open for async
  }

  if (request.action === 'saveApiKey') {
    chrome.storage.local.set({ apiKey: request.apiKey }, () => {
      sendResponse({ success: true });
    });
    return true;
  }

  if (request.action === 'getApiKey') {
    chrome.storage.local.get(['apiKey'], (result) => {
      sendResponse({ apiKey: result.apiKey || '' });
    });
    return true;
  }
});

async function analyzePageSecurity(pageData, apiKey) {
  const prompt = buildSecurityPrompt(pageData);

  const systemPrompt = 'You are an expert cybersecurity analyst. Analyze webpage data for security threats and return ONLY valid JSON - no markdown, no backticks, no preamble.\n\nReturn exactly this structure:\n{\n  "riskScore": <0-100 integer>,\n  "riskLevel": "<SAFE|LOW|MEDIUM|HIGH|CRITICAL>",\n  "summary": "<2-3 sentence plain English summary>",\n  "threats": [\n    { "type": "<threat type>", "severity": "<LOW|MEDIUM|HIGH>", "description": "<concise description>" }\n  ],\n  "positives": ["<security positive 1>", "<security positive 2>"],\n  "recommendations": ["<actionable recommendation 1>", "<actionable recommendation 2>"],\n  "verdict": "<one sentence final verdict>"\n}';

  const response = await fetch(ANTHROPIC_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1200,
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: prompt
        }
      ]
    })
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error?.message || `API error ${response.status}`);
  }

  const data = await response.json();
  const text = data.content?.[0]?.text || '';

  try {
    return JSON.parse(text.replace(/```json|```/g, '').trim());
  } catch {
    throw new Error('Failed to parse AI response');
  }
}

function buildSecurityPrompt(d) {
  return `Analyze this webpage for security threats:

URL: ${d.url}
Protocol: ${d.protocol}
Hostname: ${d.hostname}
Page Title: ${d.title}

DOMAIN FLAGS:
- HTTPS: ${d.domainFlags.isHTTPS}
- IP address used: ${d.domainFlags.hasIPAddress}
- Long subdomain chain: ${d.domainFlags.longSubdomain}
- Many hyphens in domain: ${d.domainFlags.hasManyHyphens}
- Suspicious keywords in domain: ${d.domainFlags.suspiciousKeywords}

FORMS (${d.forms.length} total):
${d.forms.map((f, i) => `  Form ${i+1}: action=${f.action}, method=${f.method}, hasPassword=${f.hasPasswordField}, hasEmail=${f.hasEmailField}, hasCreditCard=${f.hasCreditCardField}`).join('\n') || '  None'}

SUSPICIOUS PATTERNS:
- Login form present: ${d.suspiciousPatterns.hasLoginForm}
- Payment form present: ${d.suspiciousPatterns.hasPaymentForm}
- HTTP used with sensitive form: ${d.suspiciousPatterns.httpWithSensitiveForm}
- Many external links: ${d.suspiciousPatterns.manyExternalLinks} (${d.externalLinkCount}/${d.totalLinkCount})
- Hidden iframes: ${d.suspiciousPatterns.hasHiddenIframes} (${d.iframeCount} total)

EXTERNAL SCRIPTS (${d.externalScripts.length}):
${d.externalScripts.slice(0, 5).join('\n') || 'None'}

EXTERNAL LINKS SAMPLE:
${d.links.filter(l => l.isExternal).slice(0, 8).map(l => `  ${l.href}`).join('\n') || 'None'}

PAGE TEXT SAMPLE (first 800 chars):
${d.pageTextSample.substring(0, 800)}

Provide a thorough security analysis based on this data.`;
}
