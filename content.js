// content.js — Extracts security-relevant data from the current page

function extractPageData() {
  const data = {};

  // Basic page info
  data.url = window.location.href;
  data.protocol = window.location.protocol;
  data.hostname = window.location.hostname;
  data.title = document.title;

  // All links on page
  const links = Array.from(document.querySelectorAll('a[href]'));
  data.links = links.map(a => ({
    text: a.innerText?.trim().substring(0, 80) || '',
    href: a.href,
    isExternal: a.hostname !== window.location.hostname
  })).slice(0, 60);

  // External link count
  data.externalLinkCount = data.links.filter(l => l.isExternal).length;
  data.totalLinkCount = data.links.length;

  // Forms — detect login, payment, sensitive fields
  const forms = Array.from(document.querySelectorAll('form'));
  data.forms = forms.map(form => ({
    action: form.action,
    method: form.method,
    hasPasswordField: !!form.querySelector('input[type="password"]'),
    hasEmailField: !!form.querySelector('input[type="email"]'),
    hasCreditCardField: !!(
      form.querySelector('input[name*="card"]') ||
      form.querySelector('input[name*="credit"]') ||
      form.querySelector('input[name*="cvv"]') ||
      form.querySelector('input[placeholder*="card"]')
    ),
    fields: Array.from(form.querySelectorAll('input, select, textarea'))
      .map(i => ({ type: i.type, name: i.name, placeholder: i.placeholder }))
      .slice(0, 10)
  }));

  // Iframes (common in phishing)
  const iframes = Array.from(document.querySelectorAll('iframe'));
  data.iframes = iframes.map(f => ({ src: f.src, hidden: f.hidden }));

  // Scripts — look for suspicious inline or external scripts
  const scripts = Array.from(document.querySelectorAll('script[src]'));
  data.externalScripts = scripts.map(s => s.src).slice(0, 20);

  // Meta tags — check for security headers hints
  const metas = Array.from(document.querySelectorAll('meta'));
  data.metaTags = metas.map(m => ({
    name: m.name || m.httpEquiv,
    content: m.content?.substring(0, 100)
  })).filter(m => m.name);

  // Check for common phishing patterns
  data.suspiciousPatterns = {
    hasLoginForm: data.forms.some(f => f.hasPasswordField),
    hasPaymentForm: data.forms.some(f => f.hasCreditCardField),
    httpWithSensitiveForm: data.protocol === 'http:' && data.forms.some(f => f.hasPasswordField || f.hasCreditCardField),
    manyExternalLinks: data.externalLinkCount > 20,
    hasHiddenIframes: data.iframes.some(f => f.hidden),
    iframeCount: data.iframes.length,
    formCount: data.forms.length,
  };

  // Domain age heuristic (can't get real whois, but check for suspicious patterns)
  data.domainFlags = {
    hasIPAddress: /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(data.hostname),
    isHTTPS: data.protocol === 'https:',
    longSubdomain: (data.hostname.split('.').length > 4),
    hasManyHyphens: (data.hostname.split('-').length > 3),
    suspiciousKeywords: ['login', 'secure', 'verify', 'account', 'update', 'confirm', 'banking']
      .some(kw => data.hostname.toLowerCase().includes(kw))
  };

  // Page text sample (first 1500 chars visible text)
  data.pageTextSample = (document.body?.innerText || '').trim().substring(0, 1500);

  return data;
}

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'extractPageData') {
    try {
      const data = extractPageData();
      sendResponse({ success: true, data });
    } catch (e) {
      sendResponse({ success: false, error: e.message });
    }
  }
  return true;
});
