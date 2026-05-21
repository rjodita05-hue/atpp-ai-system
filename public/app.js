/* ══════════════════════════════════════════════════════════
   ATPP AI OS — app.js  v2.0
   All client-side logic
══════════════════════════════════════════════════════════ */

// ── 1. AGENT DATA ─────────────────────────────────────────
const AGENTS = [
  { id:1, name:'CEO Strategy',       icon:'🎯', desc:'Weekly plans, revenue, growth',
    quickTasks:["Give me this week's strategic priorities for ATPP","Build a 90-day growth roadmap for the next quarter","What should I focus on to grow revenue this month?","Do a SWOT analysis of where ATPP is right now"] },
  { id:2, name:'Content Research',   icon:'🔍', desc:'Trends, competitors, ideas',
    quickTasks:["Find 5 trending topics in the UK-to-US/HBCU niche this week","Analyse my top competitors and what I can learn from them","Give me 10 YouTube and TikTok video ideas for next month","What content gaps exist in my niche right now?"] },
  { id:3, name:'YouTube',            icon:'🎥', desc:'Scripts, titles, thumbnails',
    quickTasks:["Write a full YouTube script for my next video","Generate 5 title options and a thumbnail brief for my next video","Write a video description, tags, and SEO strategy","Plan my next 4 YouTube videos with titles and outlines"] },
  { id:4, name:'TikTok & Shorts',    icon:'📱', desc:'Short-form, hooks, repurposing',
    quickTasks:["Write 3 TikTok scripts on a trending topic in my niche","Give me 10 hook ideas for this week's content","Create a 10-video batch filming brief for the weekend","Repurpose my latest YouTube video into 5 TikTok scripts"] },
  { id:5, name:'Sales Funnel',       icon:'💰', desc:'Leads, emails, conversion',
    quickTasks:["Write my 5-email welcome sequence for new subscribers","Write a product launch email sequence for my ebook","Write landing page copy for my main digital product","Audit my current funnel and suggest 3 improvements"] },
  { id:6, name:'Product',            icon:'📦', desc:'Ebooks, courses, pricing',
    quickTasks:["Outline a new ebook idea based on my niche","Build a product pricing strategy for my digital products","Create a full launch checklist for my next product","Give me 5 product ideas I could sell to my audience"] },
  { id:7, name:'Social Media',       icon:'📣', desc:'Calendars, captions, posting',
    quickTasks:["Generate a full week of captions across all platforms","Write 5 Instagram captions with strong hooks for this week","Create a content posting schedule for the next month","Write a Twitter/X thread about my ATPP journey"] },
  { id:8, name:'Brand Partnership',  icon:'🤝', desc:'Sponsorships, outreach, deals',
    quickTasks:["Write a cold outreach email to a brand in my niche","Build a sponsorship media kit outline","Draft a follow-up email to a brand I already reached out to","Write a brand partnership proposal template"] },
  { id:9, name:'Analytics',          icon:'📊', desc:'KPIs, performance, insights',
    quickTasks:["Run my weekly performance review using my current stats","What's my biggest growth bottleneck right now?","Analyse what content is working and what to drop","Give me a 30-day action plan based on my current metrics"] },
  { id:10,name:'Automation Systems', icon:'⚡', desc:'SOPs, tools, workflows',
    quickTasks:["Build an SOP for my weekly content creation workflow","Design a 7-day automated email sequence flow","What tools should I automate to save 5 hours a week?","Create a system for repurposing content across all platforms"] },
  { id:11,name:'System Health',      icon:'🛠', desc:'Diagnostics, bug detection, fixes',
    quickTasks:["Run a full system health check right now","What automations have failed recently and how do I fix them?","Check ecosystem memory — is everything up to date?","Why is [automation name] failing? Diagnose and suggest a fix"] },
  { id:12,name:'Etsy Store',         icon:'🛍', desc:'Listings, SEO, pricing, niches',
    quickTasks:["Research the top 3 trending Etsy digital product niches this week","Generate 2 fully SEO-optimised product listings for student planners","Audit my Etsy store and suggest 3 listing improvements","Build a pricing strategy for my template products"] },
  { id:13,name:'Gumroad/Digital',    icon:'💸', desc:'Products, funnels, launch strategy',
    quickTasks:["Create a new digital product concept I can build in 48 hours","Write a complete sales page for my flagship product","Build a 5-email launch sequence for my next product drop","Design a lead magnet + tripwire funnel for my audience"] },
  { id:14,name:'Faceless Network',   icon:'🎭', desc:'Scripts, hooks, faceless content',
    quickTasks:["Write 3 faceless TikTok scripts on finance topics","Give me 10 scroll-stopping hooks for productivity content","Write a full faceless YouTube video script on AI tools","Build a 30-day faceless content plan across 3 channels"] },
];

// ── 2. STATE ─────────────────────────────────────────────
const S = {
  activeAgent: null,
  streaming: false,
  responseText: '',
  thinkingText: '',
  thinkingDone: false,
  streamError: null,
  streamingMsgId: null,
  chainContext: null,
  chainFromName: '',
  historyOpen: false,
  paletteOpen: false,
  paletteIdx: 0,
  paletteItems: [],
  charts: {},
  analyticsDataLogged: false,
  threadCounts: {},        // agentId → message count (for sidebar badges)
};

// ── 3. STORAGE HELPERS ────────────────────────────────────
const LS = {
  get: (k, d={}) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v)    => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

// Track daily agent usage
function markAgentUsed(id) {
  const today = new Date().toDateString();
  const used = LS.get('atpp_used_today', {});
  if (used.date !== today) { LS.set('atpp_used_today', { date: today, ids: [id] }); }
  else { used.ids = [...new Set([...(used.ids||[]), id])]; LS.set('atpp_used_today', used); }
}
function isUsedToday(id) {
  const used = LS.get('atpp_used_today', {});
  return used.date === new Date().toDateString() && (used.ids||[]).includes(id);
}

// ── 4. INIT ──────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  renderSidebar();
  renderStatsBar();
  updateBriefingStatsPreview();
  initKeyboardShortcuts();
  startClock();
  renderHistory();
  renderCalendar();
  initNotifications();
  // Pre-fill context panel from storage
  loadContextPanel();
  // Set today's date in log week modal
  const lw = document.getElementById('log_week');
  if (lw) lw.value = new Date().toISOString().slice(0,10);
});

// ── 5. CLOCK ─────────────────────────────────────────────
function startClock() {
  function tick() {
    const el = document.getElementById('clockEl');
    if (el) el.textContent = new Date().toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit' });
  }
  tick();
  setInterval(tick, 1000);
}

// ── 6. TABS ──────────────────────────────────────────────
function switchTab(tab) {
  document.querySelectorAll('.tab-view').forEach(v => v.classList.remove('active'));
  const tv = document.getElementById(`tab-${tab}`);
  if (tv) tv.classList.add('active');
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.mobile-nav-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  // Sidebar only on agents tab
  const sidebar = document.getElementById('sidebar');
  if (sidebar) sidebar.style.display = tab === 'agents' ? 'flex' : 'none';
  if (tab === 'analytics')     renderAnalytics();
  if (tab === 'tracker')       renderTracker();
  if (tab === 'calendar')      renderCalendar();
  if (tab === 'businesses')    renderBusinesses();
  if (tab === 'integrations')  renderIntegrations();
}

// ── 7. SIDEBAR ───────────────────────────────────────────
function renderSidebar() {
  const list = document.getElementById('agentList');
  list.innerHTML = AGENTS.map(a => `
    <div class="agent-item${S.activeAgent?.id===a.id?' active':''}${isUsedToday(a.id)?' used-today':''}"
         id="agent-item-${a.id}" onclick="selectAgent(${a.id})">
      <span class="agent-icon">${a.icon}</span>
      <div class="agent-info">
        <div class="agent-name">${a.name}</div>
        <div class="agent-desc-small">${a.desc}</div>
      </div>
    </div>
  `).join('');
}

function selectAgent(id) {
  // Always switch to agents tab so the workspace is visible
  switchTab('agents');

  S.activeAgent = AGENTS.find(a => a.id === id);
  if (!S.activeAgent) return;
  renderSidebar();
  document.getElementById('placeholder').style.display = 'none';
  const av = document.getElementById('activeView');
  av.style.display = 'flex';
  document.getElementById('activeName').textContent = `${S.activeAgent.icon} ${S.activeAgent.name}`;
  document.getElementById('activeDesc').textContent = S.activeAgent.desc;
  document.getElementById('activeAgentStatus').textContent = S.activeAgent.name;
  renderQuickTasks(S.activeAgent);
  loadAndRenderThread(id);
  document.getElementById('taskInput').value = '';
  document.getElementById('taskInput').focus();
}

// ── 8. QUICK TASKS ────────────────────────────────────────
function renderQuickTasks(agent) {
  const el = document.getElementById('quickTasks');
  el.innerHTML = agent.quickTasks.map(t => `
    <button class="quick-task-btn" onclick="applyQuickTask(${JSON.stringify(t)})">${t}</button>
  `).join('');
}

function applyQuickTask(task) {
  const inp = document.getElementById('taskInput');
  inp.value = task;
  autoResize(inp);
  inp.focus();
}

// ── 9. BUSINESS CONTEXT ───────────────────────────────────
function loadContextPanel() {
  const ctx = LS.get('atpp_context', {});
  const fields = ['ytSubs','ytViews','ttFollowers','ttViews','emailList','revenue','products','campaign','topContent','nextLaunch','priority'];
  fields.forEach(f => {
    const el = document.getElementById(`ctx_${f}`);
    if (el && ctx[f] != null) el.value = ctx[f];
  });
}

function saveBusinessContext() {
  const ctx = {};
  const fields = ['ytSubs','ytViews','ttFollowers','ttViews','emailList','revenue','products','campaign','topContent','nextLaunch','priority'];
  fields.forEach(f => {
    const el = document.getElementById(`ctx_${f}`);
    if (el) ctx[f] = el.value;
  });
  LS.set('atpp_context', ctx);
  renderStatsBar();
  updateBriefingStatsPreview();
  closeContextPanel();
  showToast('Context saved — all agents now personalised to your stats', 'success');
}

function buildContextString() {
  const ctx = LS.get('atpp_context', {});
  if (!Object.values(ctx).some(v => v)) return '';
  const today = new Date().toLocaleDateString('en-US', { weekday:'long', year:'numeric', month:'long', day:'numeric' });
  return [
    `📅 Date: ${today}`,
    ctx.ytSubs    && `📺 YouTube: ${Number(ctx.ytSubs).toLocaleString()} subscribers${ctx.ytViews?` | ${Number(ctx.ytViews).toLocaleString()} views this week`:''}`,
    ctx.ttFollowers && `👥 TikTok: ${Number(ctx.ttFollowers).toLocaleString()} followers${ctx.ttViews?` | ${Number(ctx.ttViews).toLocaleString()} views this week`:''}`,
    ctx.emailList && `📧 Email List: ${Number(ctx.emailList).toLocaleString()} subscribers`,
    ctx.revenue   && `💰 Monthly Revenue: $${Number(ctx.revenue).toLocaleString()}`,
    ctx.products  && `📦 Active Products: ${ctx.products}`,
    ctx.campaign  && `🎯 Current Campaign: ${ctx.campaign}`,
    ctx.topContent && `🔥 Top Content: ${ctx.topContent}`,
    ctx.nextLaunch && `🚀 Next Launch: ${ctx.nextLaunch}`,
    ctx.priority  && `⚡ Priority This Week: ${ctx.priority}`,
  ].filter(Boolean).join('\n');
}

function renderStatsBar() {
  const ctx = LS.get('atpp_context', {});
  const el = document.getElementById('statsContent');
  if (!ctx.ytSubs && !ctx.ttFollowers && !ctx.emailList) {
    el.innerHTML = `<span>No business context set — click ⚙ Context to set your stats</span>`;
    return;
  }
  const chips = [];
  if (ctx.ytSubs)     chips.push(`📺 <strong>${Number(ctx.ytSubs).toLocaleString()}</strong> subs`);
  if (ctx.ttFollowers) chips.push(`👥 <strong>${Number(ctx.ttFollowers).toLocaleString()}</strong> followers`);
  if (ctx.emailList)  chips.push(`📧 <strong>${Number(ctx.emailList).toLocaleString()}</strong> emails`);
  if (ctx.revenue)    chips.push(`💰 $<strong>${Number(ctx.revenue).toLocaleString()}</strong>/mo`);
  if (ctx.priority)   chips.push(`⚡ ${ctx.priority}`);
  el.innerHTML = chips.map(c => `<span class="stat-chip">${c}</span>`).join('');
}

function updateBriefingStatsPreview() {
  const el = document.getElementById('briefStatsPreview');
  if (!el) return;
  const ctx = buildContextString();
  el.textContent = ctx || 'No context set yet. Click ⚙ Context to add your stats.';
}

function openContextPanel() {
  document.getElementById('contextOverlay').style.display = 'block';
  document.getElementById('contextPanel').style.display = 'flex';
}
function closeContextPanel() {
  document.getElementById('contextOverlay').style.display = 'none';
  document.getElementById('contextPanel').style.display = 'none';
}

// ── 10. STREAMING ─────────────────────────────────────────
function autoResize(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 140) + 'px';
}

function handleKey(e) {
  if (e.key === 'Enter' && e.ctrlKey) { e.preventDefault(); runAgent(); }
}

async function runAgent() {
  if (!S.activeAgent || S.streaming) return;
  const inp = document.getElementById('taskInput');
  const task = inp.value.trim();
  if (!task) return;

  // Clear input immediately so it's ready for next message
  inp.value = '';
  autoResize(inp);

  const msgId = Date.now().toString();

  await streamRequest('/api/run', {
    agentId: S.activeAgent.id,
    task,
    businessContext: buildContextString(),
    chainContext: S.chainContext,
    msgId,
  });

  markAgentUsed(S.activeAgent.id);
  renderSidebar();
  S.chainContext = null;
  S.chainFromName = '';
  document.getElementById('chainIndicator').style.display = 'none';
}

function startStream() {
  S.streaming = true;
  S.responseText = '';
  S.thinkingText = '';
  S.thinkingDone = false;
  S.streamError  = null;
  document.getElementById('runBtn').disabled = true;

  // task is now in the data attribute (input was already cleared by runAgent)
  const task = document.getElementById('taskInput').dataset.lastTask || '';
  const agent = S.activeAgent;
  const msgId = document.getElementById('taskInput').dataset.pendingMsgId || Date.now().toString();
  S.streamingMsgId = msgId;

  const thread = document.getElementById('chatThread');
  const empty = thread.querySelector('.chat-empty');
  if (empty) empty.remove();

  const timeStr = new Date().toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit' });
  thread.insertAdjacentHTML('beforeend', `
    <div class="chat-msg streaming" id="chat-msg-${msgId}">
      <div class="chat-user-row">
        <div class="chat-user-bubble">${escHtml(task)}</div>
        <div class="chat-user-meta">You · ${timeStr}</div>
      </div>
      <div class="agent-receipt" id="receipt-${msgId}">
        <span class="receipt-dot" id="receipt-dot-${msgId}"></span>
        <span id="receipt-text-${msgId}">${agent.icon} <strong>${agent.name}</strong> received your message — reading now…</span>
      </div>
      <div class="chat-agent-card" id="chat-card-${msgId}">
        <div class="chat-agent-header">
          <span class="chat-agent-label">${agent.icon} ${agent.name}</span>
          <span class="chat-agent-time" id="chat-time-${msgId}">received ✓</span>
        </div>
        <div class="thinking-block thinking-live" id="thinking-${msgId}" style="display:none">
          <div class="thinking-header-live">
            <span class="think-pulse"></span>
            <span>💭 Thinking…</span>
          </div>
          <div class="thinking-stream" id="thinking-stream-${msgId}"></div>
        </div>
        <div class="chat-agent-body" id="chat-body-${msgId}">
          <span style="color:var(--text3);font-size:12px;font-style:italic">Preparing response…</span>
        </div>
      </div>
    </div>`);
  scrollChatToBottom();
  updateWordCount('');
}

async function streamRequest(url, body) {
  const inp = document.getElementById('taskInput');
  // Save the task text before the input is cleared, and stamp the msgId
  if (body.task)  inp.dataset.lastTask    = body.task;
  if (body.msgId) inp.dataset.pendingMsgId = body.msgId;
  startStream();
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    await processStream(res);
  } catch (err) {
    document.getElementById('responseContent').innerHTML = `<span style="color:var(--red)">Connection error: ${err.message}</span>`;
    endStream();
  }
}

async function processStream(res) {
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let inCollab = false;
  let collabText = '';
  let collabMsgId = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split('\n');
    buf = lines.pop();

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const data = line.slice(6);
      if (data === '[DONE]') break;
      try {
        const json = JSON.parse(data);

        // ── THINKING: block start ────────────────────────────────────────
        if (json.thinkingStart) {
          const el = document.getElementById(`thinking-${S.streamingMsgId}`);
          if (el) el.style.display = 'block';
          const t = document.getElementById(`chat-time-${S.streamingMsgId}`);
          if (t) t.textContent = '💭 thinking…';
          // Update receipt banner
          const rdot  = document.getElementById(`receipt-dot-${S.streamingMsgId}`);
          const rtext = document.getElementById(`receipt-text-${S.streamingMsgId}`);
          if (rdot)  rdot.className = 'receipt-dot thinking';
          if (rtext) rtext.innerHTML = `${S.activeAgent?.icon || '🤖'} <strong>${S.activeAgent?.name || 'Agent'}</strong> is thinking through your request…`;
        }

        // ── THINKING: streaming text ─────────────────────────────────────
        if (json.thinking && json.text) {
          S.thinkingText += json.text;
          const streamEl = document.getElementById(`thinking-stream-${S.streamingMsgId}`);
          if (streamEl) {
            // Show the last ~600 chars so it scrolls naturally
            streamEl.textContent = S.thinkingText.length > 600
              ? '…' + S.thinkingText.slice(-600)
              : S.thinkingText;
            scrollChatToBottom();
          }
        }

        // ── THINKING: done — collapse to toggle ──────────────────────────
        if (json.thinkingDone) {
          S.thinkingDone = true;
          const id = S.streamingMsgId;
          const thinkEl = document.getElementById(`thinking-${id}`);
          if (thinkEl && S.thinkingText) {
            const wc = S.thinkingText.trim().split(/\s+/).length;
            thinkEl.className = 'thinking-block collapsed';
            thinkEl.innerHTML = `
              <button class="thinking-toggle" onclick="toggleThinking('${id}')">
                <span class="think-icon">💭</span>
                <span class="think-label">Reasoning · ${wc} words</span>
                <span class="think-chevron" id="think-chev-${id}">›</span>
              </button>
              <div class="thinking-content" id="think-content-${id}" style="display:none">${escHtml(S.thinkingText)}</div>`;
          } else if (thinkEl) {
            thinkEl.style.display = 'none';
          }
          const t = document.getElementById(`chat-time-${id}`);
          if (t) t.textContent = '✍️ responding…';
          // Update receipt banner
          const rdot  = document.getElementById(`receipt-dot-${id}`);
          const rtext = document.getElementById(`receipt-text-${id}`);
          if (rdot)  rdot.className = 'receipt-dot responding';
          if (rtext) rtext.innerHTML = `${S.activeAgent?.icon || '🤖'} <strong>${S.activeAgent?.name || 'Agent'}</strong> has thought it through — writing response now…`;
        }

        // ── RESPONSE text ────────────────────────────────────────────────
        if (json.text && !json.thinking && !inCollab) {
          // First chunk — update receipt banner to "responding" if not already
          if (S.responseText.length === 0) {
            const rdot  = document.getElementById(`receipt-dot-${S.streamingMsgId}`);
            const rtext = document.getElementById(`receipt-text-${S.streamingMsgId}`);
            const t     = document.getElementById(`chat-time-${S.streamingMsgId}`);
            if (rdot)  rdot.className = 'receipt-dot responding';
            if (rtext) rtext.innerHTML = `${S.activeAgent?.icon || '🤖'} <strong>${S.activeAgent?.name || 'Agent'}</strong> is responding — streaming answer…`;
            if (t && !S.thinkingDone) t.textContent = '✍️ responding…';
          }
          S.responseText += json.text;
          const bodyEl = document.getElementById(`chat-body-${S.streamingMsgId}`);
          if (bodyEl) {
            bodyEl.innerHTML = marked.parse(S.responseText) + '<span class="cursor"></span>';
            scrollChatToBottom();
          }
          updateWordCount(S.responseText);
          const compat = document.getElementById('responseContent');
          if (compat) compat.textContent = S.responseText;
        }

        if (json.error) {
          S.streamError = json.error;
          const bodyEl = document.getElementById(`chat-body-${S.streamingMsgId}`);
          const rdot  = document.getElementById(`receipt-dot-${S.streamingMsgId}`);
          const rtext = document.getElementById(`receipt-text-${S.streamingMsgId}`);
          const t     = document.getElementById(`chat-time-${S.streamingMsgId}`);
          if (bodyEl) bodyEl.innerHTML = `<div style="color:var(--red);padding:4px 0"><strong>⚠ Agent error:</strong> ${escHtml(json.error)}</div>`;
          if (rdot)  { rdot.className = 'receipt-dot'; rdot.style.background = 'var(--red)'; rdot.style.animation = 'none'; }
          if (rtext) rtext.innerHTML = `<span style="color:var(--red)">Request failed — see error above</span>`;
          if (t)     t.textContent = 'failed';
        }

        // ── COLLABORATION: start ─────────────────────────────────────────
        if (json.collabStart) {
          inCollab = true;
          collabText = '';
          collabMsgId = `collab-${Date.now()}`;

          // Finalise primary response first
          const bodyEl = document.getElementById(`chat-body-${S.streamingMsgId}`);
          if (bodyEl) bodyEl.innerHTML = marked.parse(S.responseText);

          document.getElementById('chatThread').insertAdjacentHTML('beforeend', `
            <div class="collab-msg" id="${collabMsgId}">
              <div class="collab-banner">
                <span>${json.agentIcon} <strong>${json.agentName}</strong></span>
                <span class="collab-label">auto-joining</span>
              </div>
              <div class="chat-agent-card">
                <div class="chat-agent-header">
                  <span class="chat-agent-label">${json.agentIcon} ${json.agentName}</span>
                  <span class="chat-agent-time" id="collab-time-${collabMsgId}">Responding…</span>
                </div>
                <div class="chat-agent-body" id="collab-body-${collabMsgId}"><span class="cursor"></span></div>
              </div>
            </div>`);
          scrollChatToBottom();
        }

        // ── COLLABORATION: streaming text ────────────────────────────────
        if (json.collabText && inCollab) {
          collabText += json.collabText;
          const el = document.getElementById(`collab-body-${collabMsgId}`);
          if (el) {
            el.innerHTML = marked.parse(collabText) + '<span class="cursor"></span>';
            scrollChatToBottom();
          }
        }

        // ── COLLABORATION: done ──────────────────────────────────────────
        if (json.collabDone) {
          inCollab = false;
          const el = document.getElementById(`collab-body-${collabMsgId}`);
          if (el) el.innerHTML = marked.parse(collabText);
          const t = document.getElementById(`collab-time-${collabMsgId}`);
          if (t) t.textContent = new Date().toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit' });
        }

      } catch {}
    }
  }

  // Final render — only replace body if we actually got text (don't wipe errors)
  const bodyEl = document.getElementById(`chat-body-${S.streamingMsgId}`);
  if (bodyEl && S.responseText.trim()) {
    bodyEl.innerHTML = marked.parse(S.responseText);
  }

  endStream();
  if (!S.streamError) saveToHistory();
  S.streamError = null;
}

function endStream() {
  S.streaming = false;
  document.getElementById('runBtn').disabled = false;
  document.getElementById('taskInput').focus();
  updateWordCount(S.responseText);

  const msgEl = document.getElementById(`chat-msg-${S.streamingMsgId}`);
  if (msgEl) {
    msgEl.classList.remove('streaming');
    const timeEl = document.getElementById(`chat-time-${S.streamingMsgId}`);
    if (timeEl) timeEl.textContent = new Date().toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit' });

    // Replace receipt banner with a compact summary line
    const receipt = document.getElementById(`receipt-${S.streamingMsgId}`);
    if (receipt) {
      if (S.streamError) {
        receipt.innerHTML = `<span style="color:var(--red)">✗ Failed</span> <span style="color:var(--text3)">— check your API key in .env</span>`;
      } else {
        const words = S.responseText.trim().split(/\s+/).length;
        receipt.innerHTML = `<span style="color:var(--green)">✓</span> <span style="color:var(--text3)">Response complete · ${words.toLocaleString()} words</span>`;
      }
      receipt.style.background = 'none';
      receipt.style.border = 'none';
      receipt.style.padding = '2px 0 6px 0';
    }

    const card = msgEl.querySelector('.chat-agent-card');
    if (card && !card.querySelector('.chat-agent-footer')) {
      const id = S.streamingMsgId;
      const words = S.responseText.trim().split(/\s+/).length;
      const footer = document.createElement('div');
      footer.className = 'chat-agent-footer';
      footer.innerHTML = `
        <button class="rbtn" onclick="copyMsgContent('${id}')">Copy</button>
        <button class="rbtn" onclick="downloadMsgContent('${id}', '')">↓ .md</button>
        <button class="rbtn accent" onclick="chainFromMsgContent('${id}')">Chain →</button>
        <span class="chat-word-count">${words.toLocaleString()} words</span>`;
      card.appendChild(footer);
    }
  }
}

function clearResponse() {
  S.responseText = '';
  S.streamingMsgId = null;
  updateWordCount('');
  updateWordCount('');
}

function updateWordCount(text) {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const chars = text.length;
  const badge = document.getElementById('wordCountBadge');
  const status = document.getElementById('statusWordCount');
  const str = words > 0 ? `${words.toLocaleString()} words · ${chars.toLocaleString()} chars` : '';
  if (badge) badge.textContent = str;
  if (status) status.textContent = str;
}

// ── 11. HISTORY ──────────────────────────────────────────
function saveToHistory() {
  if (!S.responseText.trim() || !S.activeAgent) return;
  const task = document.getElementById('taskInput').value.trim();
  const id = S.streamingMsgId || Date.now().toString();
  const entry = {
    id,
    agentId: S.activeAgent.id,
    agentName: S.activeAgent.name,
    agentIcon: S.activeAgent.icon,
    task,
    output: S.responseText,
    timestamp: new Date().toISOString(),
  };
  const history = LS.get('atpp_history', []);
  // Remove any existing entry with this id to avoid duplicates
  const filtered = history.filter(h => h.id !== id);
  filtered.unshift(entry);
  if (filtered.length > 200) filtered.pop();
  LS.set('atpp_history', filtered);
  renderHistory();
}

function renderHistory() {
  const history = LS.get('atpp_history', []);
  const search = document.getElementById('historySearch')?.value.toLowerCase() || '';
  const filter = document.getElementById('historyFilter')?.value || '';

  // Build filter options
  const filterEl = document.getElementById('historyFilter');
  if (filterEl && filterEl.options.length <= 1) {
    AGENTS.forEach(a => {
      const opt = document.createElement('option');
      opt.value = a.id;
      opt.textContent = `${a.icon} ${a.name}`;
      filterEl.appendChild(opt);
    });
  }

  const filtered = history.filter(h => {
    if (filter && h.agentId != filter) return false;
    if (search && !h.task.toLowerCase().includes(search) && !h.output.toLowerCase().includes(search)) return false;
    return true;
  });

  const list = document.getElementById('historyList');
  if (!list) return;

  if (!filtered.length) {
    list.innerHTML = `<div style="text-align:center;padding:30px;color:var(--text3);font-size:12px;">No history yet</div>`;
    return;
  }

  list.innerHTML = filtered.map(h => {
    const date = new Date(h.timestamp);
    const timeStr = date.toLocaleDateString('en-US', { month:'short', day:'numeric' }) + ' ' +
                    date.toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit' });
    const preview = h.output.replace(/[#*`_]/g,'').slice(0,80) + (h.output.length > 80 ? '…' : '');
    return `
      <div class="history-item" data-id="${h.id}">
        <div class="history-item-top">
          <span class="history-agent">${h.agentIcon} ${h.agentName}</span>
          <span class="history-time">${timeStr}</span>
        </div>
        <div class="history-task">${h.task}</div>
        <div class="history-preview">${preview}</div>
        <div class="history-item-actions">
          <button class="hist-btn" onclick="loadHistoryItem('${h.id}')">Load</button>
          <button class="hist-btn" onclick="copyHistoryItem('${h.id}')">Copy</button>
          <button class="hist-btn danger" onclick="deleteHistoryItem('${h.id}')">Delete</button>
        </div>
      </div>
    `;
  }).join('');
}

function loadHistoryItem(id) {
  const history = LS.get('atpp_history', []);
  const item = history.find(h => h.id === id);
  if (!item) return;
  const agent = AGENTS.find(a => a.id === item.agentId);
  if (agent && S.activeAgent?.id !== agent.id) selectAgent(agent.id);
  // Scroll to the specific message (with a small delay for render)
  setTimeout(() => {
    const msgEl = document.getElementById(`chat-msg-${id}`);
    if (msgEl) {
      msgEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      msgEl.classList.add('highlight');
      setTimeout(() => msgEl.classList.remove('highlight'), 1500);
    }
  }, 80);
  S.responseText = item.output;
  const compat = document.getElementById('responseContent');
  if (compat) compat.textContent = item.output;
  updateWordCount(item.output);
  if (S.historyOpen && window.innerWidth <= 768) toggleHistory();
}

function copyHistoryItem(id) {
  const history = LS.get('atpp_history', []);
  const item = history.find(h => h.id === id);
  if (item) { navigator.clipboard.writeText(item.output); showToast('Copied to clipboard', 'success'); }
}

function deleteHistoryItem(id) {
  let history = LS.get('atpp_history', []);
  history = history.filter(h => h.id !== id);
  LS.set('atpp_history', history);
  renderHistory();
}

function clearHistory() {
  if (!confirm('Clear all history? This cannot be undone.')) return;
  LS.set('atpp_history', []);
  renderHistory();
  showToast('History cleared', 'info');
}

function toggleHistory() {
  S.historyOpen = !S.historyOpen;
  document.getElementById('historyPanel').classList.toggle('open', S.historyOpen);
  document.getElementById('histBtn').style.color = S.historyOpen ? 'var(--blue)' : '';
  if (S.historyOpen) renderHistory();
}

// ── 11b. CHAT THREAD ─────────────────────────────────────

function escHtml(str) {
  return String(str)
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;');
}

function scrollChatToBottom() {
  const wrap = document.getElementById('chatThreadWrap');
  if (wrap) wrap.scrollTop = wrap.scrollHeight;
}

// ── 11c. SERVER-DRIVEN PER-AGENT THREADS ─────────────────────────────────

async function loadAndRenderThread(agentId) {
  const threadEl = document.getElementById('chatThread');
  if (!threadEl) return;

  // Show loading state instantly, then fetch
  threadEl.innerHTML = `<div class="chat-empty"><div class="chat-empty-icon" style="opacity:.4">⏳</div><p style="color:var(--text3)">Loading conversation…</p></div>`;

  let msgs = [];
  try {
    msgs = await fetch(`/api/conversations/${agentId}`).then(r => r.json());
    if (!Array.isArray(msgs)) msgs = [];
  } catch { msgs = []; }

  // Update thread meta bar
  updateThreadMeta(agentId, msgs.length);
  renderThread(agentId, msgs);
}

function updateThreadMeta(agentId, msgCount) {
  let meta = document.getElementById('threadMeta');
  if (!meta) return;
  if (msgCount === 0) {
    meta.style.display = 'none';
    return;
  }
  meta.style.display = 'flex';
  const turns = Math.floor(msgCount / 2);
  document.getElementById('threadMsgCount').textContent =
    `${turns} turn${turns !== 1 ? 's' : ''} · ${msgCount} messages`;
  const clearBtn = document.getElementById('threadClearBtn');
  if (clearBtn) clearBtn.onclick = () => clearAgentConversation(agentId);
}

function renderThread(agentId, msgs) {
  const threadEl = document.getElementById('chatThread');
  if (!threadEl) return;
  const agent = AGENTS.find(a => a.id === agentId) || {};

  if (!msgs.length) {
    threadEl.innerHTML = `<div class="chat-empty" id="chatEmpty"><div class="chat-empty-icon">💬</div><p>No conversations yet with this agent</p><p style="font-size:11px;margin-top:4px;color:var(--text3)">Use quick tasks above or type a prompt below</p></div>`;
    return;
  }

  let html = '';
  let i = 0;
  while (i < msgs.length) {
    const msg = msgs[i];

    if (msg.role === 'user') {
      const timeStr = new Date(msg.ts).toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit' });
      const dateStr = new Date(msg.ts).toLocaleDateString('en-US', { month:'short', day:'numeric' });
      const next = msgs[i + 1];
      let agentHtml = '';

      if (next && next.role === 'assistant') {
        const aTime = new Date(next.ts).toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit' });
        const aDate = new Date(next.ts).toLocaleDateString('en-US', { month:'short', day:'numeric' });
        const words = next.content.trim().split(/\s+/).length;
        const aId = next.id;

        const thinkHtml = next.thinking ? `
          <div class="thinking-block collapsed" id="thinking-${aId}">
            <button class="thinking-toggle" onclick="toggleThinking('${aId}')">
              <span class="think-icon">💭</span>
              <span class="think-label">Reasoning · ${next.thinking.trim().split(/\s+/).length} words</span>
              <span class="think-chevron" id="think-chev-${aId}">›</span>
            </button>
            <div class="thinking-content" id="think-content-${aId}" style="display:none">${escHtml(next.thinking)}</div>
          </div>` : '';

        agentHtml = `
          <div class="chat-agent-card">
            <div class="chat-agent-header">
              <span class="chat-agent-label">${agent.icon || '🤖'} ${agent.name || 'Agent'}</span>
              <span class="chat-agent-time">${next.collab ? '(auto-collab) · ' : ''}${aDate} ${aTime}</span>
            </div>
            ${thinkHtml}
            <div class="chat-agent-body" id="chat-body-${aId}">${marked.parse(next.content)}</div>
            <div class="chat-agent-footer">
              <button class="rbtn" onclick="copyMsgContent('${aId}')">Copy</button>
              <button class="rbtn" onclick="downloadMsgContent('${aId}', ${JSON.stringify(msg.content.slice(0,40))})">↓ .md</button>
              <button class="rbtn accent" onclick="chainFromMsgContent('${aId}')">Chain →</button>
              <span class="chat-word-count">${words.toLocaleString()} words</span>
            </div>
          </div>`;
        i += 2;
      } else {
        i++;
      }

      html += `
        <div class="chat-msg" id="chat-msg-${msg.id}">
          <div class="chat-user-row">
            <div class="chat-user-bubble">${escHtml(msg.content)}</div>
            <div class="chat-user-meta">You · ${dateStr} ${timeStr}</div>
          </div>
          ${agentHtml}
        </div>`;
    } else {
      i++;
    }
  }

  threadEl.innerHTML = html;
  scrollChatToBottom();
}

// Keep old chatMsgHTML for any legacy History panel calls
function chatMsgHTML(entry) {
  const d = new Date(entry.timestamp || entry.ts);
  const timeStr = d.toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit' });
  const dateStr = d.toLocaleDateString('en-US', { month:'short', day:'numeric' });
  const words = (entry.output || '').trim().split(/\s+/).length;
  const id = entry.id;
  return `<div class="chat-msg" id="chat-msg-${id}">
    <div class="chat-user-row">
      <div class="chat-user-bubble">${escHtml(entry.task || entry.content || '')}</div>
      <div class="chat-user-meta">You · ${dateStr} ${timeStr}</div>
    </div>
    <div class="chat-agent-card">
      <div class="chat-agent-header">
        <span class="chat-agent-label">${entry.agentIcon || '🤖'} ${entry.agentName || 'Agent'}</span>
        <span class="chat-agent-time">${dateStr} ${timeStr}</span>
      </div>
      <div class="chat-agent-body" id="chat-body-${id}">${marked.parse(entry.output || entry.content || '')}</div>
      <div class="chat-agent-footer">
        <button class="rbtn" onclick="copyMsg('${id}')">Copy</button>
        <button class="rbtn" onclick="downloadMsg('${id}')">↓ .md</button>
        <button class="rbtn accent" onclick="chainFromMsg('${id}')">Chain →</button>
        <span class="chat-word-count">${words.toLocaleString()} words</span>
      </div>
    </div>
  </div>`;
}

// ── New message action helpers ────────────────────────────────────────────

function toggleThinking(id) {
  const content = document.getElementById(`think-content-${id}`);
  const chev    = document.getElementById(`think-chev-${id}`);
  if (!content) return;
  const open = content.style.display !== 'none';
  content.style.display = open ? 'none' : 'block';
  if (chev) chev.textContent = open ? '›' : '⌄';
}

function copyMsgContent(id) {
  const el = document.getElementById(`chat-body-${id}`);
  if (el) { navigator.clipboard.writeText(el.innerText); showToast('Copied', 'success'); }
}

function downloadMsgContent(id, taskLabel) {
  const el = document.getElementById(`chat-body-${id}`);
  if (!el) return;
  const blob = new Blob([el.innerText], { type: 'text/markdown' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${(taskLabel || 'response').replace(/[^a-z0-9]/gi,'_').slice(0,30)}.md`;
  a.click();
}

function chainFromMsgContent(id) {
  const el = document.getElementById(`chat-body-${id}`);
  if (!el) return;
  S.chainContext = el.innerText;
  S.chainFromName = S.activeAgent?.name || 'Agent';
  document.getElementById('chainFrom').textContent = S.chainFromName;
  document.getElementById('chainIndicator').style.display = 'flex';
  showToast('Chained — now select another agent', 'info');
}

async function clearAgentConversation(agentId) {
  if (!confirm(`Clear all conversation history with ${AGENTS.find(a=>a.id===agentId)?.name || 'this agent'}?\nThis cannot be undone.`)) return;
  await fetch(`/api/conversations/${agentId}`, { method: 'DELETE' });
  updateThreadMeta(agentId, 0);
  renderThread(agentId, []);
  showToast('Conversation cleared', 'info');
}

function copyMsg(id) {
  const history = LS.get('atpp_history', []);
  const item = history.find(h => h.id === id);
  const text = item?.output || (id === S.streamingMsgId ? S.responseText : '');
  if (text) {
    navigator.clipboard.writeText(text).then(() => showToast('Copied to clipboard', 'success'));
  }
}

function downloadMsg(id) {
  const history = LS.get('atpp_history', []);
  const item = history.find(h => h.id === id);
  const text = item?.output || (id === S.streamingMsgId ? S.responseText : '');
  if (!text) return;
  const blob = new Blob([text], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `atpp-${id}.md`;
  a.click();
  URL.revokeObjectURL(url);
}

function chainFromMsg(id) {
  const history = LS.get('atpp_history', []);
  const item = history.find(h => h.id === id);
  if (!item) return;
  S.responseText = item.output;
  openChainModal();
}

// ── 12. AGENT CHAINING ────────────────────────────────────
function openChainModal() {
  if (!S.responseText.trim()) { showToast('Run an agent first to chain its output', 'error'); return; }
  const select = document.getElementById('chainTarget');
  select.innerHTML = AGENTS.filter(a => a.id !== S.activeAgent?.id)
    .map(a => `<option value="${a.id}">${a.icon} ${a.name}</option>`).join('');
  document.getElementById('chainTask').value = '';
  document.getElementById('chainModal').style.display = 'flex';
}

function executeChain() {
  const targetId = parseInt(document.getElementById('chainTarget').value);
  const task = document.getElementById('chainTask').value.trim();
  if (!task) { showToast('Enter a task for the target agent', 'error'); return; }
  closeModal('chainModal');
  S.chainContext = S.responseText;
  S.chainFromName = S.activeAgent?.name || '';
  selectAgent(targetId);
  document.getElementById('taskInput').value = task;
  autoResize(document.getElementById('taskInput'));
  document.getElementById('chainFrom').textContent = S.chainFromName;
  document.getElementById('chainIndicator').style.display = 'flex';
  showToast(`Chaining ${S.chainFromName} → ${AGENTS.find(a=>a.id===targetId)?.name}`, 'info');
}

function clearChain() {
  S.chainContext = null;
  S.chainFromName = '';
  document.getElementById('chainIndicator').style.display = 'none';
}

// ── 13. COMMAND PALETTE ───────────────────────────────────
function buildPaletteItems(query) {
  const q = query.toLowerCase();
  const items = [];
  AGENTS.forEach(a => {
    if (!q || a.name.toLowerCase().includes(q) || a.desc.toLowerCase().includes(q)) {
      items.push({ icon: a.icon, name: a.name, sub: a.desc, tag: 'Agent', action: () => { selectAgent(a.id); closePalette(); switchTab('agents'); } });
    }
    a.quickTasks.forEach(t => {
      if (!q || t.toLowerCase().includes(q)) {
        items.push({ icon: a.icon, name: t, sub: a.name, tag: 'Quick Task',
          action: () => { selectAgent(a.id); applyQuickTask(t); closePalette(); switchTab('agents'); }
        });
      }
    });
  });
  [
    { icon:'📋', name:'Daily Briefing',  sub:'Generate today\'s priority plan', tag:'Action', action:()=>{ closePalette(); openBriefingModal(); } },
    { icon:'📊', name:'Weekly Audit',    sub:'Review this week\'s performance', tag:'Action', action:()=>{ closePalette(); openAuditModal(); } },
    { icon:'📅', name:'Content Calendar',sub:'Open the content calendar',       tag:'View',   action:()=>{ closePalette(); switchTab('calendar'); } },
    { icon:'📈', name:'Analytics',       sub:'Open analytics dashboard',        tag:'View',   action:()=>{ closePalette(); switchTab('analytics'); } },
    { icon:'🎯', name:'Tracker',         sub:'Brand & product tracker',         tag:'View',   action:()=>{ closePalette(); switchTab('tracker'); } },
    { icon:'🕐', name:'History',         sub:'View output history',             tag:'Action', action:()=>{ closePalette(); if(!S.historyOpen) toggleHistory(); } },
  ].forEach(i => { if (!q || i.name.toLowerCase().includes(q) || i.sub.toLowerCase().includes(q)) items.push(i); });
  return items.slice(0, 20);
}

function openPalette() {
  S.paletteOpen = true;
  document.getElementById('cmdPalette').style.display = 'flex';
  document.getElementById('paletteInput').value = '';
  document.getElementById('paletteInput').focus();
  S.paletteIdx = 0;
  S.paletteItems = buildPaletteItems('');
  renderPaletteList();
}
function closePalette() {
  S.paletteOpen = false;
  document.getElementById('cmdPalette').style.display = 'none';
}

function renderPaletteList() {
  const list = document.getElementById('paletteList');
  list.innerHTML = S.paletteItems.map((item, i) => `
    <div class="palette-item${i===S.paletteIdx?' selected':''}" onclick="selectPaletteItem(${i})">
      <span class="palette-item-icon">${item.icon}</span>
      <div class="palette-item-main">
        <div class="palette-item-name">${item.name}</div>
        <div class="palette-item-sub">${item.sub}</div>
      </div>
      <span class="palette-item-tag">${item.tag}</span>
    </div>
  `).join('');
}

function selectPaletteItem(i) {
  const item = S.paletteItems[i ?? S.paletteIdx];
  if (item) item.action();
}

document.getElementById('paletteInput').addEventListener('input', e => {
  S.paletteItems = buildPaletteItems(e.target.value);
  S.paletteIdx = 0;
  renderPaletteList();
});

document.getElementById('paletteInput').addEventListener('keydown', e => {
  if (e.key === 'ArrowDown') { e.preventDefault(); S.paletteIdx = Math.min(S.paletteIdx+1, S.paletteItems.length-1); renderPaletteList(); }
  if (e.key === 'ArrowUp')   { e.preventDefault(); S.paletteIdx = Math.max(S.paletteIdx-1, 0); renderPaletteList(); }
  if (e.key === 'Enter')     { e.preventDefault(); selectPaletteItem(); }
  if (e.key === 'Escape')    closePalette();
});

document.getElementById('cmdPalette').addEventListener('click', e => {
  if (e.target === document.getElementById('cmdPalette')) closePalette();
});

// ── 14. KEYBOARD SHORTCUTS ────────────────────────────────
function initKeyboardShortcuts() {
  document.addEventListener('keydown', e => {
    const tag = document.activeElement.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if (e.key === 'Escape') {
      if (S.paletteOpen) closePalette();
      else if (document.getElementById('contextPanel').style.display !== 'none') closeContextPanel();
      else document.querySelectorAll('.modal-overlay').forEach(m => { if (m.style.display !== 'none') m.style.display = 'none'; });
      return;
    }
    if (e.ctrlKey || e.metaKey) {
      if (e.key === 'k') { e.preventDefault(); openPalette(); return; }
      if (e.key === 'Enter' && !S.paletteOpen) { runAgent(); return; }
      if (e.key === 'h') { e.preventDefault(); toggleHistory(); return; }
      if (e.key === 'b') { e.preventDefault(); openBriefingModal(); return; }
      if (e.key >= '1' && e.key <= '9') { e.preventDefault(); selectAgent(parseInt(e.key)); switchTab('agents'); return; }
      if (e.key === '0') { e.preventDefault(); selectAgent(10); switchTab('agents'); return; }
    }
    if (e.key === '?' && !typing) { document.getElementById('shortcutsModal').style.display = 'flex'; }
  });
}

// ── 15. DAILY BRIEFING ────────────────────────────────────
function openBriefingModal() {
  updateBriefingStatsPreview();
  document.getElementById('briefingModal').style.display = 'flex';
}

async function runBriefing() {
  closeModal('briefingModal');
  S.activeAgent = { id: 'briefing', name: 'Daily Briefing', icon: '📋', desc: 'ATPP daily priority plan',
    quickTasks: [] };
  document.getElementById('placeholder').style.display = 'none';
  document.getElementById('activeView').style.display = 'flex';
  document.getElementById('activeName').textContent = '📋 Daily Briefing';
  document.getElementById('activeDesc').textContent = 'ATPP daily priority plan';
  document.getElementById('quickTasks').innerHTML = '';
  document.getElementById('taskInput').value = 'Daily briefing';

  await streamRequest('/api/briefing', {
    context: document.getElementById('briefContext').value,
    schedule: document.getElementById('briefSchedule').value,
    businessContext: buildContextString(),
  });
}

function pinBriefing() {
  if (!S.responseText) { showToast('No briefing to pin', 'error'); return; }
  LS.set('atpp_pinned_briefing', S.responseText);
  document.getElementById('pinnedContent').innerHTML = marked.parse(S.responseText.slice(0, 500) + '...');
  document.getElementById('pinnedBriefing').style.display = 'block';
  showToast("Briefing pinned — visible all day", 'success');
}

function unpinBriefing() {
  LS.set('atpp_pinned_briefing', null);
  document.getElementById('pinnedBriefing').style.display = 'none';
}

// Restore pinned briefing on load
window.addEventListener('load', () => {
  const pinned = LS.get('atpp_pinned_briefing', null);
  if (pinned) {
    document.getElementById('pinnedContent').innerHTML = marked.parse(pinned.slice(0, 500) + '...');
    document.getElementById('pinnedBriefing').style.display = 'block';
  }
});

// ── 16. WEEKLY AUDIT ──────────────────────────────────────
function openAuditModal() {
  const ctx = LS.get('atpp_context', {});
  if (ctx.ytViews)  document.getElementById('audit_ytViews').value  = ctx.ytViews;
  if (ctx.ttViews)  document.getElementById('audit_ttViews').value  = ctx.ttViews;
  if (ctx.emailList) document.getElementById('audit_emailSubs').value = ctx.emailList;
  if (ctx.revenue)  document.getElementById('audit_revenue').value  = ctx.revenue;
  document.getElementById('auditModal').style.display = 'flex';
}

async function runAudit() {
  closeModal('auditModal');
  S.activeAgent = { id:'audit', name:'Weekly Audit', icon:'📊', desc:'ATPP business performance review', quickTasks:[] };
  document.getElementById('placeholder').style.display = 'none';
  document.getElementById('activeView').style.display = 'flex';
  document.getElementById('activeName').textContent = '📊 Weekly Audit';
  document.getElementById('activeDesc').textContent = 'ATPP business performance review';
  document.getElementById('quickTasks').innerHTML = '';
  document.getElementById('taskInput').value = 'Weekly audit';

  await streamRequest('/api/audit', {
    ytViews:   document.getElementById('audit_ytViews').value,
    ttViews:   document.getElementById('audit_ttViews').value,
    emailSubs: document.getElementById('audit_emailSubs').value,
    revenue:   document.getElementById('audit_revenue').value,
    notable:   document.getElementById('audit_notable').value,
    businessContext: buildContextString(),
  });
}

// ── 17. CALENDAR ─────────────────────────────────────────
const DAYS     = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const PLATFORMS = [
  { key:'tiktok',    label:'TikTok' },
  { key:'youtube',   label:'YouTube' },
  { key:'instagram', label:'Instagram' },
  { key:'twitter',   label:'Twitter/X' },
  { key:'email',     label:'Email' },
];

function renderCalendar() {
  const grid = document.getElementById('calendarGrid');
  if (!grid) return;
  const cal = LS.get('atpp_calendar', {});

  let html = '<div class="cal-header" style="grid-column:1;grid-row:1;"></div>';
  DAYS.forEach((d,i) => { html += `<div class="cal-header" style="grid-column:${i+2};grid-row:1;">${d}</div>`; });

  PLATFORMS.forEach((p, pi) => {
    html += `<div class="cal-row-label ${p.key}" style="grid-column:1;grid-row:${pi+2};">${p.label}</div>`;
    DAYS.forEach((d, di) => {
      const key = `${p.key}_${di}`;
      const val = cal[key] || '';
      html += `<div class="cal-cell ${p.key}" style="grid-column:${di+2};grid-row:${pi+2};">
        <textarea placeholder="..." data-key="${key}" oninput="saveCalCell(this)">${val}</textarea>
      </div>`;
    });
  });

  grid.innerHTML = html;
}

function saveCalCell(el) {
  const cal = LS.get('atpp_calendar', {});
  cal[el.dataset.key] = el.value;
  LS.set('atpp_calendar', cal);
}

function clearCalendar() {
  if (!confirm('Clear the calendar?')) return;
  LS.set('atpp_calendar', {});
  renderCalendar();
}

function copyAllCaptions() {
  const cal = LS.get('atpp_calendar', {});
  let out = `ATPP Content Calendar — Week of ${new Date().toLocaleDateString()}\n\n`;
  DAYS.forEach((d, di) => {
    const dayItems = PLATFORMS.map(p => {
      const v = cal[`${p.key}_${di}`];
      return v ? `  ${p.label}: ${v}` : null;
    }).filter(Boolean);
    if (dayItems.length) out += `${d}:\n${dayItems.join('\n')}\n\n`;
  });
  navigator.clipboard.writeText(out).then(() => showToast('All captions copied', 'success'));
}

async function generateWeekCalendar() {
  const theme = document.getElementById('calTheme').value;
  showToast('Generating calendar via Social Media Agent…', 'info');
  try {
    const res = await fetch('/api/calendar', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ theme, businessContext: buildContextString() }),
    });

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = '', full = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream:true });
      const lines = buf.split('\n'); buf = lines.pop();
      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const data = line.slice(6);
        if (data === '[DONE]') break;
        try { const j = JSON.parse(data); if (j.text) full += j.text; } catch {}
      }
    }
    parseCalendarOutput(full);
  } catch (err) {
    showToast('Calendar generation failed: ' + err.message, 'error');
  }
}

function parseCalendarOutput(text) {
  const cal = LS.get('atpp_calendar', {});
  const dayMap = { monday:0, tuesday:1, wednesday:2, thursday:3, friday:4, saturday:5, sunday:6 };
  const platMap = { tiktok:'tiktok', youtube:'youtube', instagram:'instagram', twitter:'twitter', 'twitter/x':'twitter', email:'email' };
  let curDay = -1;
  text.split('\n').forEach(line => {
    const dl = line.replace(/^#+\s*/,'').toLowerCase().trim();
    if (dayMap[dl] !== undefined) { curDay = dayMap[dl]; return; }
    if (curDay < 0) return;
    const m = line.match(/^\*{0,2}(\w[\w/]+)\*{0,2}:\s*(.+)/i);
    if (m) {
      const pk = platMap[m[1].toLowerCase()];
      if (pk) { const key = `${pk}_${curDay}`; cal[key] = (cal[key] ? cal[key]+'\n' : '') + m[2].trim(); }
    }
  });
  LS.set('atpp_calendar', cal);
  renderCalendar();
  showToast('Calendar generated!', 'success');
}

// ── 18. ANALYTICS ─────────────────────────────────────────
function renderAnalytics() {
  const data = LS.get('atpp_analytics', []);
  const ctx = LS.get('atpp_context', {});

  // Stat cards
  const statEl = document.getElementById('statCards');
  if (statEl) {
    const latest = data[data.length-1] || {};
    const prev = data[data.length-2] || {};
    const diff = (a, b) => { const d = a - b; return d > 0 ? `<span class="chg up">▲ ${d.toLocaleString()}</span>` : d < 0 ? `<span class="chg down">▼ ${Math.abs(d).toLocaleString()}</span>` : ''; };
    statEl.innerHTML = [
      { val: ctx.ytSubs||latest.ytSubs||0,       lbl:'YouTube Subscribers',   d: diff(+(ctx.ytSubs||0), +(prev.ytSubs||0)) },
      { val: ctx.ttFollowers||latest.ttFollowers||0, lbl:'TikTok Followers',  d: diff(+(ctx.ttFollowers||0), +(prev.ttFollowers||0)) },
      { val: ctx.emailList||latest.emailList||0,  lbl:'Email Subscribers',     d: diff(+(ctx.emailList||0), +(prev.emailList||0)) },
      { val: `$${(+(ctx.revenue||latest.revenue||0)).toLocaleString()}`, lbl:'Monthly Revenue', d:'' },
    ].map(s => `
      <div class="stat-card">
        <div class="val">${typeof s.val==='number'?s.val.toLocaleString():s.val}</div>
        <div class="lbl">${s.lbl}</div>
        ${s.d ? `<div>${s.d}</div>` : ''}
      </div>
    `).join('');
  }

  // Charts
  if (data.length < 2) {
    ['chartAudience','chartEmail','chartRevenue'].forEach(id => {
      const c = document.getElementById(id);
      if (c) { const ctx2 = c.getContext('2d'); ctx2.fillStyle = 'var(--text3)'; ctx2.font = '12px sans-serif'; ctx2.fillText('Log at least 2 weeks of data to see charts', 10, 40); }
    });
    return;
  }

  const labels = data.map(d => d.week || d.date || 'Week');
  const cOpts = { responsive:true, plugins:{ legend:{ labels:{ color:'#8b949e', font:{size:11} } } }, scales: { x:{ ticks:{color:'#8b949e'}, grid:{color:'#21262d'} }, y:{ ticks:{color:'#8b949e'}, grid:{color:'#21262d'}, beginAtZero:false } } };

  function makeChart(id, datasets, type='line') {
    if (S.charts[id]) { S.charts[id].destroy(); }
    const canvas = document.getElementById(id);
    if (!canvas) return;
    S.charts[id] = new Chart(canvas, {
      type,
      data: { labels, datasets },
      options: { ...cOpts, ...(type==='bar' ? { plugins:{ ...cOpts.plugins } } : {}) },
    });
  }

  makeChart('chartAudience', [
    { label:'YouTube Subscribers', data: data.map(d=>d.ytSubs||0), borderColor:'#f85149', backgroundColor:'rgba(248,81,73,0.1)', tension:0.3, fill:true },
    { label:'TikTok Followers',    data: data.map(d=>d.ttFollowers||0), borderColor:'#ff69b4', backgroundColor:'rgba(255,105,180,0.1)', tension:0.3, fill:true },
  ]);
  makeChart('chartEmail', [
    { label:'Email Subscribers', data: data.map(d=>d.emailList||0), borderColor:'#3fb950', backgroundColor:'rgba(63,185,80,0.1)', tension:0.3, fill:true },
  ]);
  makeChart('chartRevenue', data.map(d=>d.revenue||0).some(v=>v) ? [
    { label:'Revenue ($)', data: data.map(d=>d.revenue||0), backgroundColor:'rgba(79,142,247,0.6)', borderColor:'#4f8ef7', borderWidth:1 },
  ] : [{ label:'Revenue ($)', data: data.map(()=>0), backgroundColor:'rgba(79,142,247,0.6)' }], 'bar');
}

function openLogWeekModal() {
  document.getElementById('log_week').value = new Date().toISOString().slice(0,10);
  const ctx = LS.get('atpp_context', {});
  if (ctx.ytSubs)     document.getElementById('log_ytSubs').value = ctx.ytSubs;
  if (ctx.ttFollowers) document.getElementById('log_ttFollowers').value = ctx.ttFollowers;
  if (ctx.emailList)  document.getElementById('log_emailList').value = ctx.emailList;
  if (ctx.revenue)    document.getElementById('log_revenue').value = ctx.revenue;
  document.getElementById('logWeekModal').style.display = 'flex';
}

function logWeekData() {
  const week = document.getElementById('log_week').value;
  const entry = {
    week: new Date(week).toLocaleDateString('en-US', { month:'short', day:'numeric' }),
    date: week,
    ytSubs:       +document.getElementById('log_ytSubs').value || 0,
    ttFollowers:  +document.getElementById('log_ttFollowers').value || 0,
    emailList:    +document.getElementById('log_emailList').value || 0,
    revenue:      +document.getElementById('log_revenue').value || 0,
  };
  const data = LS.get('atpp_analytics', []);
  const existing = data.findIndex(d => d.date === week);
  if (existing >= 0) data[existing] = entry; else data.push(entry);
  data.sort((a,b) => a.date.localeCompare(b.date));
  LS.set('atpp_analytics', data);
  closeModal('logWeekModal');
  renderAnalytics();
  showToast('Week logged successfully', 'success');
}

function sendToAnalyticsAgent() {
  const data = LS.get('atpp_analytics', []);
  if (!data.length) { showToast('No analytics data logged yet', 'error'); return; }
  const summary = data.slice(-4).map(d =>
    `${d.week}: YT ${d.ytSubs?.toLocaleString()} subs, TT ${d.ttFollowers?.toLocaleString()} followers, Email ${d.emailList?.toLocaleString()}, Revenue $${d.revenue?.toLocaleString()}`
  ).join('\n');
  selectAgent(9);
  switchTab('agents');
  document.getElementById('taskInput').value = `Analyse my last ${data.slice(-4).length} weeks of data and give me specific growth recommendations:\n\n${summary}`;
  autoResize(document.getElementById('taskInput'));
}

// ── 19. TRACKER ───────────────────────────────────────────
const STATUS_OPTIONS = ['Prospecting','Reached Out','In Conversation','Proposal Sent','Deal Closed','Declined'];

function renderTracker() {
  renderPartnerships();
  renderProducts();
}

function renderPartnerships() {
  const data = LS.get('atpp_partnerships', []);
  const tbody = document.getElementById('partnershipBody');
  if (!tbody) return;
  tbody.innerHTML = data.map((p, i) => `
    <tr>
      <td><input class="tracker-input" value="${p.brand||''}"   onchange="updatePartner(${i},'brand',this.value)"></td>
      <td><input class="tracker-input" value="${p.contact||''}" onchange="updatePartner(${i},'contact',this.value)"></td>
      <td><input class="tracker-input" type="date" value="${p.date||''}" onchange="updatePartner(${i},'date',this.value)"></td>
      <td>
        <select class="status-select" onchange="updatePartner(${i},'status',this.value)">
          ${STATUS_OPTIONS.map(s=>`<option${p.status===s?' selected':''}>${s}</option>`).join('')}
        </select>
      </td>
      <td><input class="tracker-input" type="date" value="${p.followUp||''}" onchange="updatePartner(${i},'followUp',this.value)"></td>
      <td><input class="tracker-input" type="number" value="${p.value||''}" onchange="updatePartner(${i},'value',this.value)"></td>
      <td style="white-space:nowrap">
        <button class="hist-btn" onclick="draftPartnerEmail(${i})" title="Draft follow-up email">✉</button>
        <button class="hist-btn danger" onclick="deletePartner(${i})" title="Delete">✕</button>
      </td>
    </tr>
  `).join('') || '<tr><td colspan="7" style="text-align:center;color:var(--text3);padding:20px;">No brands yet — click + Add Brand</td></tr>';
}

function addPartnership() {
  const data = LS.get('atpp_partnerships', []);
  data.push({ brand:'', contact:'', date:'', status:'Prospecting', followUp:'', value:'' });
  LS.set('atpp_partnerships', data);
  renderPartnerships();
}

function updatePartner(i, field, val) {
  const data = LS.get('atpp_partnerships', []);
  if (data[i]) { data[i][field] = val; LS.set('atpp_partnerships', data); }
}

function deletePartner(i) {
  let data = LS.get('atpp_partnerships', []);
  data.splice(i, 1);
  LS.set('atpp_partnerships', data);
  renderPartnerships();
}

function draftPartnerEmail(i) {
  const data = LS.get('atpp_partnerships', []);
  const p = data[i];
  if (!p) return;
  const task = `Draft a ${p.status === 'Reached Out' ? 'follow-up' : 'outreach'} email to ${p.brand}. Contact: ${p.contact||'unknown'}. Status: ${p.status}. Value estimate: ${p.value?'$'+p.value:'unknown'}. Make it ATPP-branded, professional but personal, and include a clear CTA.`;
  selectAgent(8);
  switchTab('agents');
  document.getElementById('taskInput').value = task;
  autoResize(document.getElementById('taskInput'));
  showToast(`Loading Brand Partnership Agent for ${p.brand}`, 'info');
}

function renderProducts() {
  const data = LS.get('atpp_products', []);
  const tbody = document.getElementById('productBody');
  if (!tbody) return;
  let total = 0;
  tbody.innerHTML = data.map((p, i) => {
    const rev = (+(p.price||0)) * (+(p.units||0));
    total += rev;
    return `
      <tr>
        <td><input class="tracker-input" value="${p.name||''}"   onchange="updateProduct(${i},'name',this.value)"></td>
        <td><input class="tracker-input" type="number" value="${p.price||''}"  onchange="updateProduct(${i},'price',this.value)"></td>
        <td><input class="tracker-input" type="number" value="${p.units||''}"  onchange="updateProduct(${i},'units',this.value)"></td>
        <td style="color:var(--green);font-weight:600">$${rev.toLocaleString()}</td>
        <td><input class="tracker-input" value="${p.platform||''}" onchange="updateProduct(${i},'platform',this.value)"></td>
        <td><input class="tracker-input" type="date" value="${p.launch||''}"   onchange="updateProduct(${i},'launch',this.value)"></td>
        <td><button class="hist-btn danger" onclick="deleteProduct(${i})">✕</button></td>
      </tr>
    `;
  }).join('') || '<tr><td colspan="7" style="text-align:center;color:var(--text3);padding:20px;">No products yet — click + Add Product</td></tr>';
  const totEl = document.getElementById('totalRevenue');
  if (totEl) totEl.innerHTML = `<strong>$${total.toLocaleString()}</strong>`;
}

function addProduct() {
  const data = LS.get('atpp_products', []);
  data.push({ name:'', price:'', units:'', platform:'', launch:'' });
  LS.set('atpp_products', data);
  renderProducts();
}

function updateProduct(i, field, val) {
  const data = LS.get('atpp_products', []);
  if (data[i]) { data[i][field] = val; LS.set('atpp_products', data); renderProducts(); }
}

function deleteProduct(i) {
  let data = LS.get('atpp_products', []);
  data.splice(i, 1);
  LS.set('atpp_products', data);
  renderProducts();
}

// ── 20. EXPORT ────────────────────────────────────────────
function copyResponse() {
  if (!S.responseText) return;
  navigator.clipboard.writeText(S.responseText).then(() => showToast('Copied to clipboard', 'success'));
}

function downloadMd() {
  if (!S.responseText) return;
  const task = (document.getElementById('taskInput').value || 'output').slice(0,30).replace(/[^a-z0-9]/gi,'_');
  const agent = S.activeAgent?.name?.toLowerCase().replace(/\s+/g,'_') || 'atpp';
  const date = new Date().toISOString().slice(0,10);
  const filename = `${agent}-${date}-${task}.md`;
  const blob = new Blob([S.responseText], { type:'text/markdown' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  showToast(`Downloaded ${filename}`, 'success');
}

async function saveToServer() {
  if (!S.responseText) return;
  try {
    const res = await fetch('/api/save', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ content: S.responseText, agentId: S.activeAgent?.id, label: S.activeAgent?.name }),
    });
    const data = await res.json();
    if (data.success) showToast(`Saved → ${data.path}`, 'success');
  } catch { showToast('Save failed', 'error'); }
}

// ── 21. NOTIFICATIONS ─────────────────────────────────────
function initNotifications() {
  if (!('Notification' in window)) return;
  if (Notification.permission === 'default') {
    setTimeout(() => {
      Notification.requestPermission();
    }, 3000);
  }
  // Daily briefing reminder at 10am
  scheduleDailyBriefingCheck();
}

function scheduleDailyBriefingCheck() {
  const now = new Date();
  const target = new Date(now);
  target.setHours(10, 0, 0, 0);
  if (now >= target) target.setDate(target.getDate() + 1);
  const ms = target - now;
  setTimeout(() => {
    const lastBriefing = LS.get('atpp_last_briefing', null);
    const today = new Date().toDateString();
    if (lastBriefing !== today && Notification.permission === 'granted') {
      new Notification('ATPP AI OS', {
        body: "Have you run your Daily Briefing today?",
        icon: '/favicon.ico',
      });
    }
    scheduleDailyBriefingCheck();
  }, Math.min(ms, 2147483647));
}

function setReminderPrompt() {
  if (!S.responseText) { showToast('No output to set a reminder for', 'error'); return; }
  const timeStr = prompt('Remind me at what time? (e.g. 7:00 PM)');
  if (!timeStr) return;
  const [time, ampm] = timeStr.split(' ');
  const [hr, min] = time.split(':').map(Number);
  let hours = hr + (ampm?.toUpperCase() === 'PM' && hr !== 12 ? 12 : 0);
  const now = new Date();
  const target = new Date(now);
  target.setHours(hours, min || 0, 0, 0);
  if (target <= now) target.setDate(target.getDate() + 1);
  const ms = target - now;
  const label = S.activeAgent?.name || 'ATPP';
  setTimeout(() => {
    if (Notification.permission === 'granted') {
      new Notification(`ATPP Reminder: ${label}`, { body: `Time to act on your ${label} output` });
    } else {
      showToast(`Reminder set for ${timeStr}`, 'success');
    }
  }, ms);
  showToast(`Reminder set for ${timeStr}`, 'success');
}

// ── 22. THEME ─────────────────────────────────────────────
function toggleTheme() {
  const html = document.documentElement;
  const isLight = html.getAttribute('data-theme') === 'light';
  html.setAttribute('data-theme', isLight ? 'dark' : 'light');
  document.getElementById('themeBtn').textContent = isLight ? '🌙' : '☀️';
  LS.set('atpp_theme', isLight ? 'dark' : 'light');
}
(function() {
  const t = LS.get('atpp_theme', 'dark');
  document.documentElement.setAttribute('data-theme', t);
  window.addEventListener('load', () => {
    const btn = document.getElementById('themeBtn');
    if (btn) btn.textContent = t === 'light' ? '☀️' : '🌙';
  });
})();

// ── 23. UTILS ─────────────────────────────────────────────
function closeModal(id) {
  document.getElementById(id).style.display = 'none';
}

function showToast(msg, type='info') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast show ${type}`;
  clearTimeout(t._timer);
  t._timer = setTimeout(() => { t.className = 'toast'; }, 3200);
}

// Close modals on overlay click
document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-overlay')) e.target.style.display = 'none';
});

// ── 24. AUTOMATIONS ──────────────────────────────────────
let autoPollingInterval = null;
let lastAutoOutputContent = '';

const SCHEDULE_LABELS = {
  '0 8 * * 1-5': 'Mon–Fri at 8:00 AM',
  '0 7 * * 1':   'Monday at 7:00 AM',
  '0 9 * * 1':   'Monday at 9:00 AM',
  '0 10 * * 1':  'Monday at 10:00 AM',
  '0 9 * * 2':   'Tuesday at 9:00 AM',
  '0 10 * * 3':  'Wednesday at 10:00 AM',
  '0 9 * * 4':   'Thursday at 9:00 AM',
  '0 17 * * 5':  'Friday at 5:00 PM',
  '0 20 * * 0':  'Sunday at 8:00 PM',
  '0 7 1 * *':   '1st of month at 7:00 AM',
  '0 11 1,15 * *':'1st & 15th at 11:00 AM',
};

async function renderAutomations() {
  const res = await fetch('/api/automations');
  const automations = await res.json();

  const grid = document.getElementById('autoGrid');
  if (!grid) return;

  if (!automations.length) {
    grid.innerHTML = `<div style="color:var(--text3);text-align:center;padding:60px;grid-column:1/-1">No automations yet. Click + New to create one.</div>`;
    return;
  }

  // Update master toggle
  const masterToggle = document.getElementById('masterToggle');
  if (masterToggle) masterToggle.checked = automations.some(a => a.enabled);

  grid.innerHTML = automations.map(auto => {
    const statusHtml = auto.running
      ? `<span class="status-dot-running"></span> Running now…`
      : auto.lastStatus === 'success'
        ? `<span class="status-dot-success">✓</span> Last run: ${formatAutoTime(auto.lastRun)}`
        : auto.lastStatus === 'error'
          ? `<span class="status-dot-error">✕</span> Error: ${(auto.lastError||'unknown').slice(0,40)}`
          : `<span style="color:var(--text3)">Not yet run</span>`;

    const stepsHtml = auto.steps.map(s =>
      `<div class="auto-step">${s.label}</div>`
    ).join('');

    return `
      <div class="auto-card${auto.running?' running':''}${!auto.enabled?' disabled':''}" id="autocard-${auto.id}">
        <div class="auto-card-top">
          <span class="auto-emoji">${auto.emoji}</span>
          <div class="auto-meta">
            <div class="auto-name">${auto.name}</div>
            <div class="auto-schedule">⏰ ${auto.scheduleLabel || auto.cron}</div>
          </div>
          <label class="toggle" title="${auto.enabled?'Enabled — click to disable':'Disabled — click to enable'}">
            <input type="checkbox" ${auto.enabled?'checked':''} onchange="toggleAuto('${auto.id}', this.checked)">
            <span class="toggle-slider"></span>
          </label>
        </div>
        <div class="auto-desc">${auto.desc || auto.description || ''}</div>
        <div class="auto-steps">${stepsHtml}</div>
        <div class="auto-status-bar">${statusHtml}</div>
        <div class="auto-footer">
          <div class="auto-actions">
            <button class="auto-btn primary" onclick="runAutoNow('${auto.id}')" ${auto.running?'disabled':''}>
              ${auto.running ? '⏳ Running…' : '▶ Run Now'}
            </button>
            ${auto.lastOutput ? `<button class="auto-btn" onclick="viewAutoOutput('${auto.id}','${auto.name}')">📄 Last Output</button>` : ''}
            <button class="auto-btn" onclick="deleteAuto('${auto.id}','${auto.name}')" style="color:var(--red)" ${auto.running?'disabled':''}>✕</button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  // Start polling if any running
  if (automations.some(a => a.running)) {
    if (!autoPollingInterval) {
      autoPollingInterval = setInterval(renderAutomations, 4000);
    }
  } else {
    clearInterval(autoPollingInterval);
    autoPollingInterval = null;
  }
}

function formatAutoTime(iso) {
  if (!iso) return 'Never';
  const d = new Date(iso);
  const now = new Date();
  const diff = now - d;
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return `${Math.floor(diff/60000)}m ago`;
  if (diff < 86400000) return d.toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit' });
  return d.toLocaleDateString('en-US', { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' });
}

async function toggleAuto(id, enabled) {
  await fetch(`/api/automations/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled }),
  });
  showToast(enabled ? 'Automation enabled ✓' : 'Automation disabled', enabled ? 'success' : 'info');
}

async function toggleAllAutomations(enabled) {
  const res = await fetch('/api/automations');
  const automations = await res.json();
  await Promise.all(automations.map(a =>
    fetch(`/api/automations/${a.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled }),
    })
  ));
  renderAutomations();
  showToast(enabled ? 'All automations enabled' : 'All automations paused', enabled ? 'success' : 'info');
}

async function runAutoNow(id) {
  showToast('Running automation…', 'info');
  await fetch(`/api/automations/${id}/run`, { method: 'POST' });
  // Start polling
  renderAutomations();
  autoPollingInterval = autoPollingInterval || setInterval(renderAutomations, 4000);
}

async function viewAutoOutput(id, name) {
  const res = await fetch(`/api/automations/${id}/output`);
  if (!res.ok) { showToast('No output file yet', 'error'); return; }
  const data = await res.json();
  lastAutoOutputContent = data.content;
  document.getElementById('autoOutputTitle').textContent = `📄 ${name}`;
  document.getElementById('autoOutputContent').innerHTML = marked.parse(data.content);
  document.getElementById('autoOutputModal').style.display = 'flex';
}

function copyAutoOutput() {
  if (lastAutoOutputContent) {
    navigator.clipboard.writeText(lastAutoOutputContent).then(() => showToast('Copied', 'success'));
  }
}

async function deleteAuto(id, name) {
  if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
  await fetch(`/api/automations/${id}`, { method: 'DELETE' });
  renderAutomations();
  showToast(`Deleted: ${name}`, 'info');
}

// ── Create Automation ────────────────────────────────────
let newAutoSteps = [];

function openCreateAutoModal() {
  newAutoSteps = [];
  document.getElementById('new_name').value = '';
  document.getElementById('new_emoji').value = '🤖';
  document.getElementById('new_desc').value = '';
  document.getElementById('autoStepsBuilder').innerHTML = '';
  addAutoStep();
  document.getElementById('createAutoModal').style.display = 'flex';
}

function addAutoStep() {
  const idx = newAutoSteps.length;
  newAutoSteps.push({ agentId: 1, task: '' });
  const builder = document.getElementById('autoStepsBuilder');
  const agentOptions = AGENTS.map(a => `<option value="${a.id}">${a.icon} ${a.name}</option>`).join('');
  const div = document.createElement('div');
  div.className = 'step-builder-row';
  div.id = `step-row-${idx}`;
  div.innerHTML = `
    <div class="step-num">${idx + 1}</div>
    <div class="step-fields">
      <select class="step-agent-select" onchange="newAutoSteps[${idx}].agentId=+this.value">${agentOptions}</select>
      <textarea class="step-task-input" placeholder="What should this agent do? Be specific." oninput="newAutoSteps[${idx}].task=this.value"></textarea>
    </div>
    <button class="step-remove" onclick="removeAutoStep(${idx})" title="Remove step">✕</button>
  `;
  builder.appendChild(div);
}

function removeAutoStep(idx) {
  newAutoSteps.splice(idx, 1);
  // Re-render all steps
  document.getElementById('autoStepsBuilder').innerHTML = '';
  const saved = [...newAutoSteps];
  newAutoSteps = [];
  saved.forEach(() => addAutoStep());
}

function updateCronPreview() {
  const sel = document.getElementById('new_schedule');
  const custom = document.getElementById('new_cron_custom');
  custom.style.display = sel.value === 'custom' ? 'block' : 'none';
}

async function createAutomation() {
  const name = document.getElementById('new_name').value.trim();
  if (!name) { showToast('Enter a name', 'error'); return; }
  if (!newAutoSteps.length || newAutoSteps.every(s => !s.task.trim())) {
    showToast('Add at least one step with a task', 'error'); return;
  }

  const schedSel = document.getElementById('new_schedule').value;
  const cronExpr = schedSel === 'custom' ? document.getElementById('new_cron_custom').value.trim() : schedSel;
  const schedLabel = SCHEDULE_LABELS[cronExpr] || cronExpr;

  const validSteps = newAutoSteps.filter(s => s.task.trim()).map(s => ({
    agentId: s.agentId,
    label: AGENTS.find(a => a.id === s.agentId)?.name || `Agent ${s.agentId}`,
    task: s.task.trim(),
  }));

  const payload = {
    name,
    emoji: document.getElementById('new_emoji').value || '🤖',
    description: document.getElementById('new_desc').value,
    scheduleLabel: schedLabel,
    cron: cronExpr,
    enabled: true,
    steps: validSteps,
  };

  await fetch('/api/automations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  closeModal('createAutoModal');
  renderAutomations();
  showToast(`"${name}" created and scheduled`, 'success');
}

// ── Context server sync ──────────────────────────────────
// Patch saveBusinessContext to also sync to server
const _origSaveCtx = saveBusinessContext;
window.saveBusinessContext = async function() {
  const fields = ['ytSubs','ytViews','ttFollowers','ttViews','emailList','revenue','products','campaign','topContent','nextLaunch','priority'];
  const ctx = {};
  fields.forEach(f => { const el = document.getElementById(`ctx_${f}`); if (el) ctx[f] = el.value; });
  // Sync to server for automations
  fetch('/api/context', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(ctx),
  }).catch(() => {});
  // Call original
  _origSaveCtx();
};

// ── Patch switchTab to start/stop polling ────────────────
const _origSwitchTab = switchTab;
window.switchTab = function(tab) {
  _origSwitchTab(tab);
  if (tab === 'automations') {
    renderAutomations();
  } else {
    clearInterval(autoPollingInterval);
    autoPollingInterval = null;
  }
  if (tab === 'command') {
    loadCommandCenterState();
    document.getElementById('sidebar').style.display = 'none';
  } else {
    document.getElementById('sidebar').style.display = '';
  }
};

// ══════════════════════════════════════════════════════════════
// COMMAND CENTER — Real-Time Autonomous Dashboard
// ══════════════════════════════════════════════════════════════

const CC_AGENTS = [
  { id: 1,  icon: '👑', name: 'CEO Strategy' },
  { id: 2,  icon: '🔍', name: 'Content Research' },
  { id: 3,  icon: '🎬', name: 'YouTube' },
  { id: 4,  icon: '⚡', name: 'TikTok & Shorts' },
  { id: 5,  icon: '💰', name: 'Sales Funnel' },
  { id: 6,  icon: '📦', name: 'Product Dev' },
  { id: 7,  icon: '📱', name: 'Social Media' },
  { id: 8,  icon: '🤝', name: 'Brand Partnership' },
  { id: 9,  icon: '📊', name: 'Analytics' },
  { id: 10, icon: '⚙', name: 'Automation' },
  { id: 11, icon: '🛠', name: 'System Health' },
];

let ccAgentStates = {};
let ccFeedItems = [];
let ccEventSource = null;

function initSSE() {
  if (ccEventSource) return; // already connected
  ccEventSource = new EventSource('/api/stream');

  ccEventSource.onmessage = (e) => {
    try { handleCCEvent(JSON.parse(e.data)); } catch {}
  };

  ccEventSource.onerror = () => {
    // Browser auto-reconnects; reset so we re-init cleanly
    ccEventSource = null;
    setTimeout(initSSE, 3000);
  };
}

function handleCCEvent(data) {
  switch (data.type) {
    case 'init':
      if (data.agentStatus) {
        Object.entries(data.agentStatus).forEach(([id, info]) => {
          ccAgentStates[parseInt(id)] = info;
        });
        renderCCAgentGrid();
      }
      if (data.memory) renderCCMemory(data.memory);
      break;

    case 'agent:start':
      ccAgentStates[data.agentId] = { status: 'running', detail: data.step || 'Working…' };
      renderCCAgentGrid();
      prependFeedItem({ icon: '▶', title: `${data.agentName || 'Agent'} started`, meta: data.step || '', time: data.ts, color: 'blue' });
      break;

    case 'agent:complete':
      ccAgentStates[data.agentId] = { status: 'completed', detail: `Done in ${data.duration}s` };
      renderCCAgentGrid();
      prependFeedItem({ icon: '✅', title: `${data.agentName || 'Agent'} done`, meta: data.step || '', time: data.ts, duration: data.duration, color: 'green' });
      setTimeout(() => {
        if (ccAgentStates[data.agentId]?.status === 'completed') {
          ccAgentStates[data.agentId] = { status: 'idle' };
          renderCCAgentGrid();
        }
      }, 30000);
      break;

    case 'automation:start':
      prependFeedItem({ icon: '⚡', title: `Automation: ${data.name}`, meta: 'Pipeline started', time: data.ts, color: 'gold' });
      break;

    case 'automation:complete':
      prependFeedItem({
        icon: data.success ? '🏆' : '❌',
        title: `${data.name} ${data.success ? 'completed' : 'failed'}`,
        meta: data.success ? 'All steps done' : (data.error || 'Error'),
        time: data.ts,
        color: data.success ? 'green' : 'red',
      });
      break;

    case 'memory:update':
      fetch('/api/memory').then(r => r.json()).then(renderCCMemory).catch(() => {});
      break;

    case 'activity:new':
      fetch('/api/activity').then(r => r.json()).then(d => updateCCMetrics(d.entries || [])).catch(() => {});
      break;

    case 'integrations:updated':
      // Live-refresh the integrations tab if it's currently open
      if (document.getElementById('tab-integrations')?.classList.contains('active')) {
        renderIntegrations();
      }
      break;

    case 'conversation:update': {
      // Keep thread meta bar in sync for the active agent
      const agentId = data.agentId;
      const msgCount = data.msgCount || 0;
      S.threadCounts[agentId] = msgCount;
      if (S.activeAgent && S.activeAgent.id === agentId) {
        updateThreadMeta(agentId, msgCount);
      }
      break;
    }

    case 'conversation:cleared': {
      const clearedId = data.agentId;
      S.threadCounts[clearedId] = 0;
      if (S.activeAgent && S.activeAgent.id === clearedId) {
        updateThreadMeta(clearedId, 0);
        renderThread(clearedId, []);
      }
      break;
    }
  }
}

async function loadCommandCenterState() {
  try {
    const [statusRes, memRes, actRes] = await Promise.all([
      fetch('/api/status').then(r => r.json()).catch(() => ({})),
      fetch('/api/memory').then(r => r.json()).catch(() => ({})),
      fetch('/api/activity').then(r => r.json()).catch(() => ({ entries: [] })),
    ]);

    // Merge server agent states
    CC_AGENTS.forEach(a => {
      const s = statusRes[a.id];
      if (s) ccAgentStates[a.id] = s;
      else if (!ccAgentStates[a.id]) ccAgentStates[a.id] = { status: 'idle' };
    });
    renderCCAgentGrid();

    // Populate feed from activity log (most recent first)
    const entries = (actRes.entries || []).slice(-30).reverse();
    ccFeedItems = entries.map(e => ({
      icon: e.status === 'completed' ? '✅' : e.status === 'failed' ? '❌' : '▶',
      title: e.agentName || `Agent ${e.agentId}`,
      meta: e.status,
      time: e.ts,
      duration: e.duration,
      color: e.status === 'completed' ? 'green' : e.status === 'failed' ? 'red' : 'blue',
    }));
    renderCCFeed();

    renderCCMemory(memRes);
    updateCCMetrics(actRes.entries || []);
  } catch (err) {
    console.error('CC load error:', err);
  }
}

function renderCCAgentGrid() {
  const grid = document.getElementById('cc-agent-grid');
  if (!grid) return;
  grid.innerHTML = CC_AGENTS.map(a => {
    const s = ccAgentStates[a.id] || { status: 'idle' };
    const label = s.status === 'running'   ? (s.detail || 'Running…')
                : s.status === 'completed' ? (s.detail || 'Done')
                : 'Idle';
    return `<div class="cc-agent-card ${s.status}" id="cc-card-${a.id}">
      <span class="cc-agent-icon">${a.icon}</span>
      <div class="cc-agent-info">
        <div class="cc-agent-name">${a.name}</div>
        <div class="cc-agent-status-text">${label}</div>
      </div>
      <div class="cc-agent-spinner"></div>
    </div>`;
  }).join('');
}

function prependFeedItem(item) {
  ccFeedItems.unshift(item);
  if (ccFeedItems.length > 60) ccFeedItems.length = 60;
  renderCCFeed();
}

function renderCCFeed() {
  const feed = document.getElementById('cc-feed');
  if (!feed) return;
  if (!ccFeedItems.length) {
    feed.innerHTML = '<div class="cc-feed-empty">No activity yet — automations appear here in real-time</div>';
    return;
  }
  feed.innerHTML = ccFeedItems.map(item => {
    const dur = item.duration != null ? ` · ${item.duration}s` : '';
    return `<div class="cc-feed-item cc-feed-${item.color || 'default'}">
      <span class="feed-icon">${item.icon}</span>
      <div class="feed-body">
        <div class="feed-title">${item.title}</div>
        ${item.meta ? `<div class="feed-meta">${item.meta}${dur}</div>` : ''}
      </div>
      <span class="feed-time">${ccFormatTime(item.time)}</span>
    </div>`;
  }).join('');
}

function renderCCMemory(memory) {
  const panel = document.getElementById('cc-memory');
  if (!panel) return;
  const entries = Object.entries(memory || {});
  if (!entries.length) {
    panel.innerHTML = '<div class="cc-memory-empty">No agent memory yet — run automations to populate ecosystem memory</div>';
    return;
  }
  panel.innerHTML = entries.map(([key, data]) => {
    const preview = (data.value || '').slice(0, 130).replace(/\n/g, ' ');
    const age = data.updatedAt ? ccFormatTime(data.updatedAt) : '';
    return `<div class="cc-memory-item">
      <div class="cc-memory-key">${key.replace(/_/g, ' ')}</div>
      <div class="cc-memory-preview">${preview}</div>
      <div class="cc-memory-age">${age}</div>
    </div>`;
  }).join('');
}

function updateCCMetrics(entries) {
  const todayStr = new Date().toDateString();
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const today = entries.filter(e => new Date(e.ts).toDateString() === todayStr).length;
  const week  = entries.filter(e => new Date(e.ts).getTime() > weekAgo).length;

  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('cc-agents-online', '14');
  set('cc-runs-today', today);
  set('cc-runs-week', week);
  const ctx = JSON.parse(localStorage.getItem('atpp_context') || '{}');
  set('cc-revenue', ctx.revenue ? `$${Number(ctx.revenue).toLocaleString()}` : '$—');
}

function ccFormatTime(ts) {
  try {
    const diff = Math.round((Date.now() - new Date(ts)) / 1000);
    if (diff < 5)    return 'just now';
    if (diff < 60)   return `${diff}s ago`;
    if (diff < 3600) return `${Math.round(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.round(diff / 3600)}h ago`;
    return new Date(ts).toLocaleDateString();
  } catch { return ''; }
}

// ══════════════════════════════════════════════════════════
//  BUSINESSES TAB
// ══════════════════════════════════════════════════════════

const BUSINESSES = [
  {
    id: 'atpp', name: 'Across The Pond Playbook', shortName: 'ATPP',
    icon: '🎓', tagline: 'UK-to-US college navigation, HBCU content & consulting',
    color: 'var(--atpp-color)', status: 'active',
    agents: [1, 2, 3, 4, 5, 6, 7, 8, 9], primaryAgent: 1,
    metrics: [
      { ctxKey: 'ytSubs',      label: 'YT Subs',   fmt: 'number' },
      { ctxKey: 'ttFollowers', label: 'TikTok',     fmt: 'number' },
      { ctxKey: 'emailList',   label: 'Email List', fmt: 'number' },
    ],
    automationIds: ['weekly-strategy', 'content-pipeline', 'social-calendar', 'friday-analytics'],
    memoryKeys: ['ceo_strategy', 'content_research', 'youtube_script', 'tiktok_scripts'],
    revenueCtxKey: 'revenue',
  },
  {
    id: 'etsy', name: 'Etsy Digital Store', shortName: 'Etsy',
    icon: '🛍', tagline: 'Productivity templates, student planners & digital downloads',
    color: 'var(--etsy-color)', status: 'building',
    agents: [12, 6, 9], primaryAgent: 12,
    metrics: [
      { lsKey: 'etsy_sales',    label: 'Sales/Mo',  fmt: 'number' },
      { lsKey: 'etsy_listings', label: 'Listings',  fmt: 'number' },
      { lsKey: 'etsy_revenue',  label: 'Revenue',   fmt: 'currency' },
    ],
    automationIds: ['etsy-niche-research', 'etsy-listings'],
    memoryKeys: ['etsy_store', 'product_ideas'],
    revenueKey: 'etsy_revenue',
  },
  {
    id: 'gumroad', name: 'Gumroad Digital Products', shortName: 'Gumroad',
    icon: '💸', tagline: 'Premium digital products, courses & launch funnels',
    color: 'var(--gumroad-color)', status: 'building',
    agents: [13, 5, 6], primaryAgent: 13,
    metrics: [
      { lsKey: 'gum_products', label: 'Products', fmt: 'number' },
      { lsKey: 'gum_sales',    label: 'Sales/Mo', fmt: 'number' },
      { lsKey: 'gum_revenue',  label: 'Revenue',  fmt: 'currency' },
    ],
    automationIds: ['gumroad-product'],
    memoryKeys: ['gumroad_products', 'sales_funnel'],
    revenueKey: 'gum_revenue',
  },
  {
    id: 'faceless', name: 'Faceless Content Network', shortName: 'Faceless',
    icon: '🎭', tagline: 'Anonymous finance, productivity & AI content at scale',
    color: 'var(--faceless-color)', status: 'building',
    agents: [14, 2, 4], primaryAgent: 14,
    metrics: [
      { lsKey: 'fl_views',    label: 'Total Views', fmt: 'number' },
      { lsKey: 'fl_channels', label: 'Channels',    fmt: 'number' },
      { lsKey: 'fl_revenue',  label: 'Revenue',     fmt: 'currency' },
    ],
    automationIds: ['faceless-daily', 'faceless-weekly'],
    memoryKeys: ['faceless_content', 'content_research'],
    revenueKey: 'fl_revenue',
  },
];

function fmtMetricVal(biz, m) {
  const ctx  = LS.get('atpp_context', {});
  const bizM = LS.get('atpp_biz_metrics', {});
  const raw  = m.ctxKey ? ctx[m.ctxKey] : bizM[m.lsKey];
  if (!raw && raw !== 0) return '—';
  const n = Number(raw);
  if (isNaN(n)) return raw;
  if (m.fmt === 'currency') return `$${n.toLocaleString()}`;
  if (n >= 1000000) return `${(n/1000000).toFixed(1)}M`;
  if (n >= 1000)    return `${(n/1000).toFixed(1)}K`;
  return n.toLocaleString();
}

async function renderBusinesses() {
  const grid = document.getElementById('bizGrid');
  if (!grid) return;

  // Fetch automations for last-run info
  let automations = [];
  let activity = [];
  try {
    [automations, activity] = await Promise.all([
      fetch('/api/automations').then(r => r.json()).catch(() => []),
      fetch('/api/activity?limit=200').then(r => r.json()).catch(() => []),
    ]);
  } catch {}

  // Holding stats bar
  updateHoldingStats(automations, activity);

  // Render each business card
  grid.innerHTML = BUSINESSES.map(biz => {
    const agentNames = biz.agents.map(id => {
      const a = AGENTS.find(x => x.id === id);
      return a ? `<span class="biz-agent-chip" onclick="goBizAgent(${id})">${a.icon} ${a.name}</span>` : '';
    }).join('');

    const metricHtml = biz.metrics.map(m => `
      <div class="biz-metric">
        <div class="biz-metric-val">${fmtMetricVal(biz, m)}</div>
        <div class="biz-metric-label">${m.label}</div>
      </div>`).join('');

    // Last automation run
    const myAutos = automations.filter(a => biz.automationIds.includes(a.id));
    const lastRan  = myAutos
      .filter(a => a.lastRun)
      .sort((a, b) => new Date(b.lastRun) - new Date(a.lastRun))[0];
    const activeCount = myAutos.filter(a => a.enabled).length;

    const activityEntry = activity.find(e =>
      biz.agents.includes(e.agentId) || biz.automationIds.includes(e.automationId)
    );

    const lastActivity = lastRan
      ? `Last run: ${ccFormatTime(lastRan.lastRun)} · ${activeCount}/${myAutos.length} automations on`
      : `${activeCount}/${myAutos.length} automations enabled — not run yet`;

    const preview = activityEntry
      ? (activityEntry.detail || activityEntry.label || 'Recent activity logged')
      : 'No recent activity — run an automation to start';

    return `
    <div class="biz-card" data-biz="${biz.id}">
      <div class="biz-card-header">
        <div class="biz-card-icon">${biz.icon}</div>
        <div class="biz-card-title-wrap">
          <div class="biz-card-name">${biz.name}</div>
          <div class="biz-card-tagline">${biz.tagline}</div>
        </div>
        <span class="biz-status-pill ${biz.status}">${biz.status}</span>
      </div>
      <div class="biz-metrics">${metricHtml}</div>
      <div class="biz-agents">
        <div class="biz-agents-label">Agents</div>
        <div class="biz-agents-chips">${agentNames}</div>
      </div>
      <div class="biz-activity">
        <div class="biz-activity-label">${lastActivity}</div>
        <div class="biz-activity-text">${preview}</div>
      </div>
      <div class="biz-card-footer">
        <button class="biz-action-btn accent" onclick="goBizAgent(${biz.primaryAgent})">🤖 Run Agent</button>
        <button class="biz-action-btn" onclick="openBizMetrics('${biz.id}')">📊 Log Stats</button>
        <button class="biz-action-btn" onclick="runFirstAuto('${biz.id}')">⚡ Auto-Run</button>
      </div>
    </div>`;
  }).join('');
}

function updateHoldingStats(automations, activity) {
  const ctx    = LS.get('atpp_context', {});
  const bizM   = LS.get('atpp_biz_metrics', {});
  const today  = new Date().toDateString();
  const todayR = activity.filter(e => new Date(e.ts).toDateString() === today).length;
  const enabled = automations.filter(a => a.enabled).length;

  // Sum revenue across all businesses
  const revKeys = ['revenue', 'etsy_revenue', 'gum_revenue', 'fl_revenue'];
  let totalRev = 0;
  revKeys.forEach(k => {
    const src = k === 'revenue' ? ctx : bizM;
    if (src[k]) totalRev += Number(src[k]) || 0;
  });

  const s = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  s('hs-revenue',     totalRev ? `$${totalRev.toLocaleString()}` : '$—');
  s('hs-agents',      '14');
  s('hs-automations', `${enabled} active`);
  s('hs-runs',        todayR);
}

function goBizAgent(agentId) {
  switchTab('agents');
  setTimeout(() => selectAgent(agentId), 50);
}

function runFirstAuto(bizId) {
  const biz = BUSINESSES.find(b => b.id === bizId);
  if (!biz?.automationIds?.length) return showToast('No automations set for this business', 'info');
  const id = biz.automationIds[0];
  fetch(`/api/automations/${id}/run`, { method: 'POST' })
    .then(() => showToast(`⚡ ${biz.shortName} automation triggered`, 'success'))
    .catch(() => showToast('Failed to trigger automation', 'error'));
}

function runAutomationFromBiz(id) {
  fetch(`/api/automations/${id}/run`, { method: 'POST' })
    .then(() => showToast('🏢 Holding Company Review started', 'success'))
    .catch(() => showToast('Trigger failed — is the server running?', 'error'));
}

// Log biz-specific stats (mini-modal style via prompt for now)
function openBizMetrics(bizId) {
  const biz  = BUSINESSES.find(b => b.id === bizId);
  const bizM = LS.get('atpp_biz_metrics', {});
  const keys = biz.metrics.filter(m => m.lsKey).map(m => m.lsKey);
  if (!keys.length) { openContextPanel(); return; }
  const vals = keys.map(k => {
    const v = prompt(`${biz.name}\n${k.replace(/_/g,' ')}: (leave blank to skip)`, bizM[k] || '');
    return [k, v];
  });
  vals.forEach(([k, v]) => { if (v !== null && v !== '') bizM[k] = v; });
  LS.set('atpp_biz_metrics', bizM);
  renderBusinesses();
  showToast(`${biz.shortName} stats updated`, 'success');
}

// ══════════════════════════════════════════════════════════
//  INTEGRATIONS TAB
// ══════════════════════════════════════════════════════════

const INTEGRATION_SECTIONS = [
  {
    title: '📺 Content Platforms', id: 'content',
    items: [
      { id: 'youtube',   name: 'YouTube',        icon: '▶️',  desc: 'Data API v3 — analytics & channel stats',
        fields: [{ key:'apiKey', label:'API Key', ph:'AIza...', type:'password' }, { key:'channelId', label:'Channel ID', ph:'UC...' }] },
      { id: 'tiktok',    name: 'TikTok',          icon: '📱',  desc: 'For Business API — content & analytics',
        fields: [{ key:'accessToken', label:'Access Token', ph:'act...', type:'password' }], manual: true },
      { id: 'instagram', name: 'Instagram',       icon: '📸',  desc: 'Graph API — posts & insights',
        fields: [{ key:'accessToken', label:'Access Token', ph:'EAA...', type:'password' }, { key:'userId', label:'User ID', ph:'17841...' }] },
      { id: 'twitter',   name: 'Twitter / X',     icon: '🐦',  desc: 'API v2 — post content & read analytics',
        fields: [{ key:'bearerToken', label:'Bearer Token', ph:'AAAA...', type:'password' }] },
    ],
  },
  {
    title: '🛒 Commerce & Payments', id: 'commerce',
    items: [
      { id: 'etsy',      name: 'Etsy',            icon: '🛍',  desc: 'Open API v3 — listings, orders & stats',
        fields: [{ key:'apiKey', label:'API Key', ph:'abc123...', type:'password' }, { key:'shopId', label:'Shop Name/ID', ph:'MyEtsyStore' }] },
      { id: 'gumroad',   name: 'Gumroad',          icon: '💸',  desc: 'API v2 — products, sales & subscriptions',
        fields: [{ key:'accessToken', label:'Access Token', ph:'gum_...', type:'password' }] },
      { id: 'stripe',    name: 'Stripe',           icon: '💳',  desc: 'Revenue tracking, invoices & payments',
        fields: [{ key:'secretKey', label:'Secret Key', ph:'sk_live_...', type:'password' }] },
      { id: 'stanstore', name: 'Stan Store',       icon: '⭐',  desc: 'Paste your Stan Store URL for agents',
        fields: [{ key:'storeUrl', label:'Store URL', ph:'stan.store/yourname' }], manual: true },
      { id: 'payhip',    name: 'Payhip',           icon: '💼',  desc: 'Affiliate & product links for agents',
        fields: [{ key:'storeUrl', label:'Store URL', ph:'payhip.com/yourname' }], manual: true },
    ],
  },
  {
    title: '📧 Email Marketing', id: 'email',
    items: [
      { id: 'convertkit', name: 'Kit (ConvertKit)', icon: '✉️', desc: 'Email list, sequences & broadcasts',
        fields: [{ key:'apiKey', label:'API Key', ph:'ck_...', type:'password' }, { key:'apiSecret', label:'API Secret', ph:'secret...', type:'password' }] },
      { id: 'beehiiv',    name: 'Beehiiv',          icon: '🐝', desc: 'Newsletter analytics & subscriber data',
        fields: [{ key:'apiKey', label:'API Key', ph:'bhv_...', type:'password' }, { key:'publicationId', label:'Publication ID', ph:'pub_...' }] },
      { id: 'mailchimp',  name: 'Mailchimp',        icon: '🐒', desc: 'Email campaigns & audience analytics',
        fields: [{ key:'apiKey', label:'API Key', ph:'abc123-us1', type:'password' }] },
    ],
  },
  {
    title: '⚡ Automation & Webhooks', id: 'automation',
    items: [
      { id: 'zapier',  name: 'Zapier',              icon: '⚡', desc: 'Webhook URL — agents trigger Zaps automatically',
        fields: [{ key:'webhookUrl', label:'Webhook URL', ph:'https://hooks.zapier.com/...' }] },
      { id: 'make',    name: 'Make (Integromat)',    icon: '🔄', desc: 'Webhook URL — trigger Make scenarios from agents',
        fields: [{ key:'webhookUrl', label:'Webhook URL', ph:'https://hook.make.com/...' }] },
      { id: 'notion',  name: 'Notion',              icon: '📓', desc: 'Save agent outputs directly to Notion',
        fields: [{ key:'token', label:'Integration Token', ph:'secret_...', type:'password' }, { key:'databaseId', label:'Database ID', ph:'abc123...' }] },
      { id: 'github',  name: 'GitHub',              icon: '🐙', desc: 'Personal access token for GitHub Actions',
        fields: [{ key:'token', label:'Access Token', ph:'ghp_...', type:'password' }, { key:'repo', label:'Repository', ph:'username/repo' }] },
    ],
  },
];

function loadIntegrations() {
  return LS.get('atpp_integrations', {});
}

function isConnected(platformId) {
  const all = loadIntegrations();
  const d   = all[platformId];
  if (!d) return false;
  return Object.values(d).some(v => v && String(v).trim().length > 0);
}

function saveIntegration(platformId) {
  const all    = loadIntegrations();
  const fields = document.querySelectorAll(`[data-int-id="${platformId}"] .int-field input`);
  const data   = {};
  fields.forEach(f => { if (f.value.trim()) data[f.dataset.key] = f.value.trim(); });
  all[platformId] = data;
  LS.set('atpp_integrations', all);

  // Also persist to server (for agent use)
  fetch('/api/integrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ platformId, data }),
  }).catch(() => {});

  // Update card UI
  const card = document.querySelector(`[data-int-id="${platformId}"]`);
  if (card) {
    const connected = Object.values(data).some(v => v);
    card.classList.toggle('connected', connected);
    const badge = card.querySelector('.int-badge');
    const btn   = card.querySelector('.int-connect-btn');
    if (badge) { badge.textContent = connected ? '● Connected' : '○ Not Connected'; badge.className = `int-badge ${connected ? 'connected' : 'disconnected'}`; }
    if (btn)   { btn.textContent = connected ? '✓ Connected — click to update' : 'Save Credentials'; btn.className = `int-connect-btn ${connected ? 'connected' : ''}`; }
  }
  showToast(`${platformId} credentials saved`, 'success');
}

async function renderIntegrations() {
  const body = document.getElementById('intPageBody');
  if (!body) return;

  // Sync server → localStorage so the UI always reflects persisted credentials
  try {
    const serverData = await fetch('/api/integrations').then(r => r.json());
    if (serverData && typeof serverData === 'object') {
      const local = loadIntegrations();
      // Merge: server wins on a per-key basis (it is the durable store)
      const merged = { ...local };
      Object.entries(serverData).forEach(([pid, val]) => {
        if (val && typeof val === 'object') merged[pid] = { ...(local[pid] || {}), ...val };
      });
      LS.set('atpp_integrations', merged);
    }
  } catch { /* offline — use whatever is in localStorage */ }

  const all = loadIntegrations();
  let connected = 0;
  let total = 0;

  body.innerHTML = INTEGRATION_SECTIONS.map(section => {
    const cards = section.items.map(item => {
      total++;
      const saved  = all[item.id] || {};
      // Ignore internal bookkeeping fields when checking connection status
      const dataFields = Object.entries(saved).filter(([k]) => !['connectedAt','updatedAt'].includes(k));
      const conn   = dataFields.some(([, v]) => v && String(v).trim());
      if (conn) connected++;
      const badgeCls  = item.manual ? 'manual' : (conn ? 'connected' : 'disconnected');
      const badgeTxt  = item.manual ? '◈ Manual'     : (conn ? '● Connected' : '○ Not Connected');
      const btnCls    = conn ? 'connected' : '';
      const btnTxt    = conn ? '✓ Connected — click to update' : 'Save Credentials';
      const lastSync  = saved.updatedAt
        ? new Date(saved.updatedAt).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' })
        : (conn ? new Date().toLocaleDateString() : null);

      const fieldsHtml = item.fields.map(f => `
        <div class="int-field">
          <label>${f.label}</label>
          <input
            data-key="${f.key}"
            type="${f.type || 'text'}"
            placeholder="${f.ph}"
            value="${saved[f.key] ? (f.type === 'password' ? '••••••••••••' : saved[f.key]) : ''}"
            autocomplete="off"
            ${f.type === 'password' ? 'onfocus="if(this.value===\'••••••••••••\')this.value=\'\'"' : ''}
          >
        </div>`).join('');

      const manualNote = item.manual ? `<div class="int-manual-note">⚠ This platform doesn't have a public API — save your URL/ID here so agents can reference it in prompts and automations.</div>` : '';

      const disconnectBtn = conn && !item.manual
        ? `<button class="int-disconnect-btn" onclick="disconnectIntegration('${item.id}')">✕ Disconnect</button>`
        : '';

      return `
      <div class="int-card ${conn ? 'connected' : ''}" data-int-id="${item.id}">
        <div class="int-card-top">
          <div class="int-platform-icon">${item.icon}</div>
          <div class="int-platform-info">
            <div class="int-platform-name">${item.name}</div>
            <div class="int-platform-desc">${item.desc}</div>
          </div>
          <span class="int-badge ${badgeCls}">${badgeTxt}</span>
        </div>
        <div class="int-fields">${fieldsHtml}</div>
        ${manualNote}
        <div class="int-actions">
          <button class="int-connect-btn ${btnCls}" onclick="saveIntegration('${item.id}')">${btnTxt}</button>
          ${disconnectBtn}
        </div>
        ${lastSync ? `<div class="int-last-sync">Last updated: ${lastSync}</div>` : ''}
      </div>`;
    }).join('');

    return `
    <div class="int-section">
      <div class="int-section-title">${section.title}</div>
      <div class="int-grid">${cards}</div>
    </div>`;
  }).join('');

  // Update summary badge
  const badge = document.getElementById('int-connected-count');
  if (badge) badge.textContent = `${connected} / ${total} connected`;
}

async function disconnectIntegration(platformId) {
  if (!confirm(`Remove credentials for ${platformId}? The agents won't have access to it until you reconnect.`)) return;

  // Remove from localStorage
  const all = loadIntegrations();
  delete all[platformId];
  LS.set('atpp_integrations', all);

  // Remove from server
  try {
    await fetch(`/api/integrations/${platformId}`, { method: 'DELETE' });
  } catch { /* best-effort */ }

  showToast(`${platformId} disconnected`, 'info');
  renderIntegrations();
}

function exportIntegrations() {
  const all = loadIntegrations();
  // Mask secret values for export
  const masked = JSON.parse(JSON.stringify(all));
  Object.keys(masked).forEach(p => {
    Object.keys(masked[p]).forEach(k => {
      if (['apiKey','accessToken','secretKey','token','bearerToken','apiSecret'].includes(k)) {
        masked[p][k] = masked[p][k] ? '***REDACTED***' : '';
      }
    });
  });
  const blob = new Blob([JSON.stringify(masked, null, 2)], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = 'atpp-integrations-config.json'; a.click();
  URL.revokeObjectURL(url);
  showToast('Integrations config exported (secrets redacted)', 'success');
}

// Start SSE connection immediately (works across all tabs)
initSSE();
// Command Center is the default tab — hide sidebar and load state
document.getElementById('sidebar').style.display = 'none';
loadCommandCenterState();
