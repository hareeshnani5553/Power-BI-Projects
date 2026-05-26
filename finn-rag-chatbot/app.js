/**
 * FINN App — app.js
 * Application lifecycle, API client, chat UI, markdown renderer, settings, RAG inspector.
 */

// ─── STATE ────────────────────────────────────────────────────────────────────
const state = {
  apiKey: 'AIzaSyCPgT7a3J969BsfSIVdQP4wXqB4K9pRD-o',
  model: 'gemini-2.0-flash',
  provider: 'gemini',       // 'gemini' | 'custom'
  customEndpoint: '',
  customApiKey: '',
  customModel: 'meta-llama/llama-3.3-70b-instruct',
  messages: [],
  isLoading: false
};

// ─── SUGGESTED QUESTIONS ──────────────────────────────────────────────────────
const SUGGESTED_QUESTIONS = [
  "What is the overall financial performance summary?",
  "Which segment generates the most profit?",
  "Compare France vs USA in terms of profit and sales.",
  "What is the performance of the Enterprise segment?",
  "Which product sells the best by revenue and profit?",
  "How do discounts impact our profit margins?",
  "What were the sales trends in 2014 vs 2013?",
  "Show me Channel Partners segment performance.",
  "Which country has the best profit margin?",
  "Break down Paseo product performance by country."
];

// ─── DOM READY ────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  initKPIs();
  renderSuggestions();
  bindEvents();
  addWelcomeMessage();
});

// ─── KPI CARDS ────────────────────────────────────────────────────────────────
function initKPIs() {
  const g = RAG.getGlobalStats();
  if (!g) return;
  document.getElementById('kpi-gross-sales').textContent = RAG.fmt$(g.grossSales);
  document.getElementById('kpi-net-profit').textContent  = RAG.fmt$(g.profit);
  document.getElementById('kpi-margin').textContent      = RAG.fmtPct(g.margin);
  document.getElementById('kpi-units').textContent       = RAG.fmtNum(g.units);
}

// ─── SUGGESTED QUESTIONS RENDER ──────────────────────────────────────────────
function renderSuggestions() {
  const list = document.getElementById('suggestion-list');
  if (!list) return;
  list.innerHTML = '';
  SUGGESTED_QUESTIONS.forEach(q => {
    const btn = document.createElement('button');
    btn.className = 'suggestion-btn';
    btn.textContent = q;
    btn.addEventListener('click', () => {
      document.getElementById('chat-input').value = q;
      handleSend();
    });
    list.appendChild(btn);
  });
}

// ─── EVENT BINDINGS ──────────────────────────────────────────────────────────
function bindEvents() {
  document.getElementById('send-btn').addEventListener('click', handleSend);
  document.getElementById('chat-input').addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  });
  document.getElementById('settings-toggle').addEventListener('click', () => {
    document.getElementById('settings-panel').classList.toggle('open');
  });
  document.getElementById('provider-select').addEventListener('change', e => {
    state.provider = e.target.value;
    document.getElementById('gemini-settings').style.display = state.provider === 'gemini' ? 'block' : 'none';
    document.getElementById('custom-settings').style.display = state.provider === 'custom' ? 'block' : 'none';
    updateModelBadge();
  });
  document.getElementById('gemini-key').value = state.apiKey;
  document.getElementById('gemini-model').value = state.model;
  document.getElementById('gemini-key').addEventListener('input', e => state.apiKey = e.target.value.trim());
  document.getElementById('gemini-model').addEventListener('change', e => { state.model = e.target.value; updateModelBadge(); });
  document.getElementById('custom-endpoint').addEventListener('input', e => state.customEndpoint = e.target.value.trim());
  document.getElementById('custom-api-key').addEventListener('input', e => state.customApiKey = e.target.value.trim());
  document.getElementById('custom-model').addEventListener('input', e => state.customModel = e.target.value.trim());

  // sidebar toggle on mobile
  document.getElementById('sidebar-toggle')?.addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('mobile-open');
  });

  // Check for PiP support
  if ("documentPictureInPicture" in window) {
    const pipBtn = document.getElementById('pip-btn');
    if (pipBtn) {
      pipBtn.style.display = 'block';
      pipBtn.addEventListener('click', togglePip);
    }
  }

  updateModelBadge();
}

let pipWindow = null;
async function togglePip() {
  if (!("documentPictureInPicture" in window)) {
    alert("Document Picture-in-Picture is not supported in this browser.");
    return;
  }

  if (window.documentPictureInPicture.window) {
    window.documentPictureInPicture.window.close();
    return;
  }

  try {
    const chatConsole = document.querySelector('.chat-main');
    
    pipWindow = await window.documentPictureInPicture.requestWindow({
      width: 450,
      height: 700,
    });

    // Copy stylesheet references to the new PiP window
    [...document.styleSheets].forEach((styleSheet) => {
      try {
        const cssRules = [...styleSheet.cssRules].map((rule) => rule.cssText).join('');
        const style = pipWindow.document.createElement('style');
        style.textContent = cssRules;
        pipWindow.document.head.appendChild(style);
      } catch (e) {
        const link = pipWindow.document.createElement('link');
        link.rel = 'stylesheet';
        link.type = styleSheet.type;
        link.media = styleSheet.media.mediaText;
        link.href = styleSheet.href;
        pipWindow.document.head.appendChild(link);
      }
    });

    const fontLink = pipWindow.document.createElement('link');
    fontLink.rel = 'stylesheet';
    fontLink.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Outfit:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap';
    pipWindow.document.head.appendChild(fontLink);

    // Apply baseline styles to PiP window
    pipWindow.document.body.style.background = '#0a0e1a';
    pipWindow.document.body.style.margin = '0';
    pipWindow.document.body.style.padding = '0';
    pipWindow.document.body.style.height = '100vh';
    pipWindow.document.body.style.overflow = 'hidden';

    // Move chatConsole to the PiP window body
    pipWindow.document.body.appendChild(chatConsole);
    chatConsole.classList.add('in-pip');

    const pipBtn = pipWindow.document.getElementById('pip-btn');
    if (pipBtn) {
      pipBtn.textContent = '📥 Return to Page';
      pipBtn.addEventListener('click', () => {
        pipWindow.close();
      });
    }

    pipWindow.addEventListener("pagehide", (event) => {
      const consoleNode = event.target.querySelector('.chat-main');
      if (consoleNode) {
        consoleNode.classList.remove('in-pip');
        const mainLayout = document.querySelector('.app-layout');
        if (mainLayout) mainLayout.appendChild(consoleNode);
      }
      
      const origPipBtn = document.getElementById('pip-btn');
      if (origPipBtn) {
        origPipBtn.textContent = '📌 Float Chat';
      }
      pipWindow = null;
    });

  } catch (err) {
    console.error("Failed to open Picture-in-Picture window:", err);
  }
}

function updateModelBadge() {
  const badge = document.getElementById('model-badge');
  if (state.provider === 'gemini') {
    badge.textContent = state.model;
  } else {
    badge.textContent = state.customModel || 'Custom Model';
  }
}

// ─── WELCOME MESSAGE ──────────────────────────────────────────────────────────
function addWelcomeMessage() {
  const welcome = `👋 **Welcome to FINN** — your Financial Intelligence & Narrative Navigator.

I'm connected to the **Claude test.pbix** dataset with **700 rows** of financial data spanning **Sep 2013 – Dec 2014**.

Ask me anything about **sales, profit, costs, discounts**, or performance across **countries, segments, products, and time periods**.

Try clicking one of the suggested questions on the left, or type your own question below!`;
  appendMessage('assistant', welcome, null);
}

// ─── SEND HANDLER ────────────────────────────────────────────────────────────
async function handleSend() {
  const input = document.getElementById('chat-input');
  const query = input.value.trim();
  if (!query || state.isLoading) return;

  input.value = '';
  appendMessage('user', query);
  state.isLoading = true;
  showLoading(true);

  try {
    const ragResult = RAG.buildPrompt(query);
    const responseText = await callLLM(ragResult);
    appendMessage('assistant', responseText, ragResult);
  } catch (err) {
    appendMessage('error', `⚠️ **Error:** ${err.message}`);
  } finally {
    state.isLoading = false;
    showLoading(false);
  }
}

// ─── LLM API CLIENT ──────────────────────────────────────────────────────────
async function callLLM(ragResult) {
  if (state.provider === 'gemini') {
    return callGemini(ragResult);
  } else {
    return callCustom(ragResult);
  }
}

async function callGemini(ragResult) {
  if (!state.apiKey) throw new Error('Gemini API key is not set. Please configure it in settings.');
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${state.model}:generateContent?key=${state.apiKey}`;
  const body = {
    system_instruction: { parts: [{ text: ragResult.systemPrompt }] },
    contents: [{ parts: [{ text: ragResult.userQuery }] }],
    generationConfig: { temperature: 0.3, maxOutputTokens: 2048 }
  };
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(`Gemini API error ${res.status}: ${errData.error?.message || res.statusText}`);
  }
  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || 'No response generated.';
}

async function callCustom(ragResult) {
  if (!state.customEndpoint) throw new Error('Custom API endpoint is not set.');
  const url = state.customEndpoint;
  const body = {
    model: state.customModel,
    messages: [
      { role: 'system', content: ragResult.systemPrompt },
      { role: 'user', content: ragResult.userQuery }
    ],
    temperature: 0.3,
    max_tokens: 2048
  };
  const headers = { 'Content-Type': 'application/json' };
  if (state.customApiKey) headers['Authorization'] = `Bearer ${state.customApiKey}`;

  const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(`API error ${res.status}: ${errData.error?.message || res.statusText}`);
  }
  const data = await res.json();
  return data.choices?.[0]?.message?.content || 'No response generated.';
}

// ─── CHAT UI ──────────────────────────────────────────────────────────────────
function appendMessage(role, text, ragResult = null) {
  const container = document.getElementById('chat-messages');
  const msgEl = document.createElement('div');
  msgEl.className = `msg msg-${role}`;

  const avatar = document.createElement('div');
  avatar.className = 'msg-avatar';
  avatar.textContent = role === 'user' ? '👤' : role === 'error' ? '⚠️' : '🤖';

  const bubble = document.createElement('div');
  bubble.className = 'msg-bubble';

  const content = document.createElement('div');
  content.className = 'msg-content';
  content.innerHTML = renderMarkdown(text);

  bubble.appendChild(content);

  // RAG Inspector
  if (ragResult && role === 'assistant') {
    const inspector = buildRAGInspector(ragResult);
    bubble.appendChild(inspector);
  }

  msgEl.appendChild(avatar);
  msgEl.appendChild(bubble);
  container.appendChild(msgEl);
  container.scrollTop = container.scrollHeight;
}

function showLoading(show) {
  const el = document.getElementById('loading-indicator');
  el.style.display = show ? 'flex' : 'none';
  if (show) {
    const container = document.getElementById('chat-messages');
    container.scrollTop = container.scrollHeight;
  }
}

// ─── MARKDOWN RENDERER ──────────────────────────────────────────────────────
function renderMarkdown(text) {
  if (!text) return '';
  let html = escapeHtml(text);

  // Bold
  html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  // Italic
  html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Headers
  html = html.replace(/^#### (.*$)/gm, '<h4>$1</h4>');
  html = html.replace(/^### (.*$)/gm, '<h3>$1</h3>');
  html = html.replace(/^## (.*$)/gm, '<h2>$1</h2>');
  html = html.replace(/^# (.*$)/gm, '<h1>$1</h1>');

  // [FLAG] highlights
  html = html.replace(/\[FLAG\]/g, '<span class="flag-badge">⚠ FLAG</span>');

  // [INFERENCE]
  html = html.replace(/\[INFERENCE[^\]]*\]/g, '<span class="inference-badge">💡 INFERENCE</span>');

  // [DB: financials]
  html = html.replace(/\[DB:\s*financials\]/g, '<span class="db-badge">DB: financials</span>');

  // [LOW SAMPLE]
  html = html.replace(/\[LOW SAMPLE\]/g, '<span class="low-sample-badge">⚠ LOW SAMPLE</span>');

  // Arrows for recommendations
  html = html.replace(/^→ /gm, '<span class="rec-arrow">→</span> ');

  // Bullet lists
  html = html.replace(/^[-•] (.*$)/gm, '<li>$1</li>');
  html = html.replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>');
  // Cleanup nested ul
  html = html.replace(/<\/ul>\s*<ul>/g, '');

  // Numbered lists
  html = html.replace(/^\d+\.\s(.*$)/gm, '<li class="numbered">$1</li>');

  // Line breaks
  html = html.replace(/\n\n/g, '</p><p>');
  html = html.replace(/\n/g, '<br>');
  html = '<p>' + html + '</p>';

  // Clean empty paragraphs
  html = html.replace(/<p>\s*<\/p>/g, '');

  return html;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ─── RAG INSPECTOR ──────────────────────────────────────────────────────────
function buildRAGInspector(ragResult) {
  const wrapper = document.createElement('div');
  wrapper.className = 'rag-inspector';

  const toggle = document.createElement('button');
  toggle.className = 'rag-toggle';
  toggle.innerHTML = '🔍 <span>RAG Inspector</span> <span class="rag-chevron">▶</span>';
  toggle.addEventListener('click', () => {
    wrapper.classList.toggle('open');
    toggle.querySelector('.rag-chevron').textContent = wrapper.classList.contains('open') ? '▼' : '▶';
  });

  const details = document.createElement('div');
  details.className = 'rag-details';

  const dims = ragResult.dims;
  const agg = ragResult.agg;

  let html = '<div class="rag-section"><h4>🎯 Extracted Dimensions</h4><table>';
  Object.entries(dims).forEach(([key, val]) => {
    if (val.length > 0) html += `<tr><td>${key}</td><td>${val.join(', ')}</td></tr>`;
  });
  if (Object.values(dims).every(v => v.length === 0)) html += '<tr><td colspan="2">No specific dimensions detected — global scope</td></tr>';
  html += '</table></div>';

  html += `<div class="rag-section"><h4>📊 Filtered Results</h4><p>${ragResult.filteredRows.length} / 700 rows matched</p></div>`;

  if (agg) {
    html += `<div class="rag-section"><h4>📈 Computed Aggregates</h4><table>
      <tr><td>Gross Sales</td><td>${RAG.fmt$(agg.grossSales)}</td></tr>
      <tr><td>Discounts</td><td>${RAG.fmt$(agg.discounts)}</td></tr>
      <tr><td>Net Sales</td><td>${RAG.fmt$(agg.netSales)}</td></tr>
      <tr><td>COGS</td><td>${RAG.fmt$(agg.cogs)}</td></tr>
      <tr><td>Profit</td><td>${RAG.fmt$(agg.profit)}</td></tr>
      <tr><td>Margin</td><td>${RAG.fmtPct(agg.margin)}</td></tr>
      <tr><td>Units Sold</td><td>${RAG.fmtNum(agg.units)}</td></tr>
    </table></div>`;
  }

  details.innerHTML = html;
  wrapper.appendChild(toggle);
  wrapper.appendChild(details);
  return wrapper;
}
