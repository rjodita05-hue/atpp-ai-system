import Anthropic from '@anthropic-ai/sdk';
import cron from 'node-cron';
import express from 'express';
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: '10mb' }));
app.use(express.static(join(__dirname, 'public')));

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// ── PATHS ─────────────────────────────────────────────────────────────────
const AGENTS_DIR       = join(__dirname, 'agents');
const OUTPUTS_DIR      = join(__dirname, 'outputs');
const TEMPLATES_DIR    = join(__dirname, 'templates');
const AUTOMATIONS_FILE    = join(__dirname, 'automations.json');
const CONTEXT_FILE        = join(__dirname, 'context.json');
const MEMORY_FILE         = join(__dirname, 'memory.json');
const ACTIVITY_FILE       = join(__dirname, 'activity.json');
const INTEGRATIONS_FILE   = join(__dirname, 'integrations.json');
const CONVERSATIONS_FILE  = join(__dirname, 'conversations.json');
const OUTPUT_SUBDIRS   = { 3:'scripts', 4:'scripts', 5:'emails', 7:'captions', 12:'etsy', 13:'gumroad', 14:'faceless' };

const AGENT_FILES = {
  1:'01_ceo_strategy.md', 2:'02_content_research.md',
  3:'03_youtube.md',      4:'04_tiktok_shorts.md',
  5:'05_sales_funnel.md', 6:'06_product.md',
  7:'07_social_media.md', 8:'08_brand_partnership.md',
  9:'09_analytics.md',    10:'10_automation.md',
  11:'11_maintenance.md', 12:'12_etsy.md',
  13:'13_gumroad.md',     14:'14_faceless.md',
};

// Which memory keys each agent reads when it runs
const MEMORY_INJECT = {
  1: [],
  2: ['ceo_strategy'],
  3: ['ceo_strategy', 'content_research'],
  4: ['content_research', 'youtube_script'],
  5: ['ceo_strategy', 'analytics_report'],
  6: ['ceo_strategy', 'analytics_report'],
  7: ['ceo_strategy', 'content_research', 'tiktok_scripts'],
  8: ['ceo_strategy', 'analytics_report'],
  9: ['ceo_strategy'],
  10: ['ceo_strategy', 'analytics_report'],
  11: ['ceo_strategy','content_research','youtube_script','tiktok_scripts','sales_funnel','product_ideas','social_calendar','brand_outreach','analytics_report','automation_audit'],
  12: ['ceo_strategy', 'analytics_report', 'product_ideas'],
  13: ['ceo_strategy', 'product_ideas', 'sales_funnel'],
  14: ['content_research', 'ceo_strategy'],
};

// Which memory key each agent writes its output to
const MEMORY_KEYS = {
  1:'ceo_strategy', 2:'content_research', 3:'youtube_script',
  4:'tiktok_scripts', 5:'sales_funnel', 6:'product_ideas',
  7:'social_calendar', 8:'brand_outreach', 9:'analytics_report', 10:'automation_audit',
  11:'system_health', 12:'etsy_store', 13:'gumroad_products', 14:'faceless_content',
};

const AGENT_NAMES = {
  1:'CEO Strategy', 2:'Content Research', 3:'YouTube',
  4:'TikTok & Shorts', 5:'Sales Funnel', 6:'Product',
  7:'Social Media', 8:'Brand Partnership', 9:'Analytics', 10:'Automation Systems',
  11:'System Health', 12:'Etsy Store', 13:'Gumroad/Digital', 14:'Faceless Network',
};

const AGENT_ICONS = {
  1:'🎯', 2:'🔍', 3:'🎥', 4:'📱', 5:'💰',
  6:'📦', 7:'📣', 8:'🤝', 9:'📊', 10:'⚡', 11:'🛠',
  12:'🛍', 13:'💸', 14:'🎭',
};

// In-memory agent status tracker
const agentStatus = {};
Object.keys(AGENT_FILES).forEach(id => {
  agentStatus[+id] = { status:'idle', task:'', lastRun:null, duration:null, tasksToday:0 };
});

// ── SSE / REAL-TIME BROADCAST ─────────────────────────────────────────────
const sseClients = new Set();

function broadcast(type, data) {
  const payload = `data: ${JSON.stringify({ type, ...data, ts: new Date().toISOString() })}\n\n`;
  sseClients.forEach(c => { try { c.write(payload); } catch {} });
}

// ── SHARED MEMORY ─────────────────────────────────────────────────────────
function loadMemory() {
  if (!existsSync(MEMORY_FILE)) return {};
  try { return JSON.parse(readFileSync(MEMORY_FILE, 'utf-8')); } catch { return {}; }
}

function updateMemory(key, value) {
  const mem = loadMemory();
  mem[key] = { value: value.slice(0, 3000), updatedAt: new Date().toISOString() };
  writeFileSync(MEMORY_FILE, JSON.stringify(mem, null, 2));
  broadcast('memory:update', { key, preview: value.slice(0, 120), updatedAt: mem[key].updatedAt });
}

function buildMemoryBlock(agentId) {
  const keys = MEMORY_INJECT[agentId] || [];
  if (!keys.length) return '';
  const mem = loadMemory();
  const parts = keys.filter(k => mem[k]).map(k => {
    const age = Math.round((Date.now() - new Date(mem[k].updatedAt)) / 60000);
    const ageStr = age < 60 ? `${age}m ago` : `${Math.round(age/60)}h ago`;
    return `### ${k.replace(/_/g,' ').toUpperCase()} (from ${ageStr})\n${mem[k].value.slice(0,800)}`;
  });
  if (!parts.length) return '';
  return `\n\n## ECOSYSTEM MEMORY — Shared context from other agents\n\n${parts.join('\n\n---\n\n')}\n`;
}

// ── ACTIVITY LOG ──────────────────────────────────────────────────────────
function loadActivity() {
  if (!existsSync(ACTIVITY_FILE)) return [];
  try { return JSON.parse(readFileSync(ACTIVITY_FILE, 'utf-8')); } catch { return []; }
}

function logActivity(entry) {
  const activity = loadActivity();
  const full = { id: `${Date.now()}_${Math.random().toString(36).slice(2,6)}`, ...entry, ts: new Date().toISOString() };
  activity.unshift(full);
  if (activity.length > 1000) activity.length = 1000;
  writeFileSync(ACTIVITY_FILE, JSON.stringify(activity));
  broadcast('activity:new', { entry: full });
  return full;
}

// ── SYSTEM DIAGNOSTICS (for Agent 11) ─────────────────────────────────────
function buildSystemDiagnostics() {
  const now = Date.now();
  const cutoff24h = now - 24 * 60 * 60 * 1000;
  const activity = loadActivity();
  const mem = loadMemory();
  const automations = loadAutomations();

  // Last 25 activity entries
  const recentActivity = activity.slice(0, 25);
  const activityLines = recentActivity.map(e => {
    const ago = Math.round((now - new Date(e.ts)) / 60000);
    const agoStr = ago < 60 ? `${ago}m ago` : `${Math.round(ago/60)}h ago`;
    return `  [${agoStr}] ${e.label || e.type}${e.detail ? ` — ${e.detail}` : ''}`;
  }).join('\n');

  // Failure count last 24h
  const recentFails = activity.filter(e =>
    new Date(e.ts).getTime() > cutoff24h &&
    (e.type === 'automation_fail' || (e.label && e.label.includes('❌')))
  );
  const recentSuccess = activity.filter(e =>
    new Date(e.ts).getTime() > cutoff24h &&
    (e.type === 'agent_complete' || e.type === 'interactive_complete' || e.type === 'automation_complete')
  );

  // Automation health
  const autoLines = automations.map(a => {
    const lastRun = a.lastRun ? `last ran ${Math.round((now - new Date(a.lastRun)) / 3600000)}h ago` : 'never run';
    const status = a.enabled ? (a.lastStatus === 'success' ? '✅' : a.lastStatus === 'fail' ? '❌' : '⏳') : '⏸ disabled';
    return `  ${status} "${a.name}" (${a.scheduleLabel}) — ${lastRun}`;
  }).join('\n');

  // Memory health
  const memLines = Object.entries(mem).map(([key, data]) => {
    const ageMin = Math.round((now - new Date(data.updatedAt)) / 60000);
    const ageStr = ageMin < 60 ? `${ageMin}m ago` : `${Math.round(ageMin/60)}h ago`;
    const preview = (data.value || '').slice(0, 80).replace(/\n/g, ' ');
    return `  ${key}: updated ${ageStr} — "${preview}…"`;
  }).join('\n') || '  (no memory entries yet)';

  // Agents that have never written to memory
  const allKeys = Object.values(MEMORY_KEYS);
  const missingKeys = allKeys.filter(k => !mem[k]);
  const missingStr = missingKeys.length ? missingKeys.join(', ') : 'none';

  const now_str = new Date().toLocaleString('en-US', { dateStyle:'medium', timeStyle:'short' });

  return `\n\n## LIVE SYSTEM DIAGNOSTICS\n\n` +
    `**Scan Time:** ${now_str}\n` +
    `**Successes (last 24h):** ${recentSuccess.length}\n` +
    `**Failures (last 24h):** ${recentFails.length}\n` +
    `**Missing memory keys:** ${missingStr}\n\n` +
    `### Recent Activity Log (last 25 events)\n${activityLines || '  (no activity yet)'}\n\n` +
    `### Automation Health\n${autoLines}\n\n` +
    `### Ecosystem Memory Status\n${memLines}\n`;
}

// ── CONVERSATIONS (per-agent persistent threads) ─────────────────────────
function loadConversations() {
  if (!existsSync(CONVERSATIONS_FILE)) return {};
  try { return JSON.parse(readFileSync(CONVERSATIONS_FILE, 'utf-8')); } catch { return {}; }
}
function saveConversations(convs) {
  writeFileSync(CONVERSATIONS_FILE, JSON.stringify(convs, null, 2));
}
function getThread(agentId) {
  return loadConversations()[String(agentId)] || [];
}
function appendToThread(agentId, role, content, opts = {}) {
  const convs = loadConversations();
  const key = String(agentId);
  if (!convs[key]) convs[key] = [];
  const msg = {
    id: opts.id || `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    role,
    content: (content || '').slice(0, 4000),
    ts: new Date().toISOString(),
  };
  if (opts.thinking) msg.thinking = opts.thinking.slice(0, 3000);
  if (opts.collab)   msg.collab = true;
  convs[key].push(msg);
  if (convs[key].length > 40) convs[key] = convs[key].slice(-40);
  saveConversations(convs);
  broadcast('conversation:update', { agentId: parseInt(agentId), role, msgCount: convs[key].length });
  return msg;
}

// What other agents have been discussing — injected into every prompt
function buildCrossAgentContext(excludeAgentId) {
  const convs = loadConversations();
  const entries = Object.entries(convs)
    .filter(([id]) => parseInt(id) !== excludeAgentId && AGENT_NAMES[parseInt(id)])
    .map(([id, msgs]) => ({
      id: parseInt(id),
      msgs: msgs.filter(m => !m.collab),
      lastTs: msgs.length ? msgs[msgs.length - 1].ts : '0',
    }))
    .filter(a => a.msgs.length > 0)
    .sort((a, b) => b.lastTs.localeCompare(a.lastTs))
    .slice(0, 6);
  if (!entries.length) return '';
  const parts = entries.map(({ id, msgs }) => {
    const lines = msgs.slice(-4).map(m => {
      const who = m.role === 'user' ? 'Ryan' : AGENT_NAMES[id];
      return `  ${who}: ${m.content.slice(0, 280).replace(/\n+/g, ' ')}`;
    }).join('\n');
    return `### ${AGENT_ICONS[id]} ${AGENT_NAMES[id]}\n${lines}`;
  });
  return `\n\n## OTHER AGENT CONVERSATIONS (context from the rest of your team)\n\n${parts.join('\n\n---\n\n')}\n`;
}

// ── AUTO-COLLABORATION ROUTING ────────────────────────────────────────────
const COLLAB_TRIGGERS = [
  { agentId: 9,  min: 2, words: ['data','metrics','stats','performance','views','subscribers','revenue','growth','numbers','kpi','analytics'] },
  { agentId: 3,  min: 2, words: ['video','script','youtube','thumbnail','title','hook','watch time','channel','shorts'] },
  { agentId: 5,  min: 2, words: ['email','funnel','conversion','launch','sequence','email list','offer','price point'] },
  { agentId: 2,  min: 2, words: ['trend','research','topic','niche','viral','competitor','content idea','trending'] },
  { agentId: 7,  min: 2, words: ['instagram','twitter','social media','caption','platform','tiktok caption'] },
  { agentId: 12, min: 2, words: ['etsy','template','listing','shop','digital product','printable'] },
  { agentId: 13, min: 2, words: ['gumroad','ebook','course','passive income','digital download','product page'] },
  { agentId: 14, min: 2, words: ['faceless','anonymous','voiceover','stock footage','narration channel'] },
];

function detectCollaboration(responseText, primaryAgentId) {
  const lower = responseText.toLowerCase();
  let bestId = null, bestScore = 0;
  for (const t of COLLAB_TRIGGERS) {
    if (t.agentId === primaryAgentId || !AGENT_FILES[t.agentId]) continue;
    const score = t.words.filter(w => lower.includes(w)).length;
    if (score >= t.min && score > bestScore) { bestId = t.agentId; bestScore = score; }
  }
  return bestId;
}

// ── INTEGRATIONS STORAGE ──────────────────────────────────────────────────
function loadIntegrations() {
  if (!existsSync(INTEGRATIONS_FILE)) return {};
  try { return JSON.parse(readFileSync(INTEGRATIONS_FILE, 'utf-8')); } catch { return {}; }
}

function saveIntegrations(integrations) {
  writeFileSync(INTEGRATIONS_FILE, JSON.stringify(integrations, null, 2));
}

// Injects a "CONNECTED PLATFORMS" section into any agent prompt so agents
// know which external accounts are live and can reference them.
function buildIntegrationsBlock() {
  const ints = loadIntegrations();
  const connected = Object.entries(ints).filter(([, v]) => v && v.connectedAt);
  if (!connected.length) return '';
  const lines = connected.map(([id, v]) => {
    const label = id.charAt(0).toUpperCase() + id.slice(1).replace(/_/g, ' ');
    const when  = new Date(v.connectedAt).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' });
    return `  • ${label} — connected ${when}`;
  }).join('\n');
  return `\n\n## CONNECTED PLATFORM INTEGRATIONS\n\n${lines}\n`;
}

// ── STORAGE HELPERS ───────────────────────────────────────────────────────
function readAgent(file) { return readFileSync(join(AGENTS_DIR, file), 'utf-8'); }
function readTemplate(file) {
  const p = join(TEMPLATES_DIR, file);
  return existsSync(p) ? readFileSync(p, 'utf-8') : '';
}

function loadServerContext() {
  if (!existsSync(CONTEXT_FILE)) return '';
  try {
    const ctx = JSON.parse(readFileSync(CONTEXT_FILE, 'utf-8'));
    const today = new Date().toLocaleDateString('en-US', { weekday:'long', year:'numeric', month:'long', day:'numeric' });
    const lines = [
      `📅 Date: ${today}`,
      ctx.ytSubs     && `📺 YouTube: ${Number(ctx.ytSubs).toLocaleString()} subscribers${ctx.ytViews?` | ${Number(ctx.ytViews).toLocaleString()} views this week`:''}`,
      ctx.ttFollowers && `👥 TikTok: ${Number(ctx.ttFollowers).toLocaleString()} followers${ctx.ttViews?` | ${Number(ctx.ttViews).toLocaleString()} views this week`:''}`,
      ctx.emailList  && `📧 Email List: ${Number(ctx.emailList).toLocaleString()} subscribers`,
      ctx.revenue    && `💰 Monthly Revenue: $${Number(ctx.revenue).toLocaleString()}`,
      ctx.products   && `📦 Active Products: ${ctx.products}`,
      ctx.campaign   && `🎯 Current Campaign: ${ctx.campaign}`,
      ctx.topContent && `🔥 Top Content: ${ctx.topContent}`,
      ctx.nextLaunch && `🚀 Next Launch: ${ctx.nextLaunch}`,
      ctx.priority   && `⚡ Priority This Week: ${ctx.priority}`,
    ].filter(Boolean).join('\n');
    return lines ? `\n\n## LIVE BUSINESS CONTEXT\n\n${lines}\n` : '';
  } catch { return ''; }
}

function buildContextBlock(text) {
  return text ? `\n\n## LIVE BUSINESS CONTEXT\n\n${text}\n` : '';
}

function sseHeaders(res) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
}

// ── ANTHROPIC SDK: STREAMING ──────────────────────────────────────────────
async function runClaude(res, prompt) {
  try {
    const stream = client.messages.stream({
      model: 'claude-opus-4-5',
      max_tokens: 8096,
      messages: [{ role: 'user', content: prompt }],
    });
    for await (const chunk of stream) {
      if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
        res.write(`data: ${JSON.stringify({ text: chunk.delta.text })}\n\n`);
      }
    }
    res.write('data: [DONE]\n\n');
    res.end();
  } catch (err) {
    res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
  }
}

// ── ANTHROPIC SDK: NON-STREAMING (for automation pipelines) ───────────────
async function runClaudeSync(prompt) {
  const msg = await client.messages.create({
    model: 'claude-opus-4-5',
    max_tokens: 8096,
    messages: [{ role: 'user', content: prompt }],
  });
  return msg.content[0].text;
}

// ══════════════════════════════════════════════════════════════════════════
//  AUTOMATION ENGINE
// ══════════════════════════════════════════════════════════════════════════

const DEFAULT_AUTOMATIONS = [
  {
    id:'daily-brief', name:'Daily Morning Brief', emoji:'🌅',
    description:'Auto-generates your ATPP daily priority briefing every weekday morning.',
    scheduleLabel:'Mon–Fri at 8:00 AM', cron:'0 8 * * 1-5', enabled:true,
    steps:[{ type:'briefing', label:'Daily Briefing', task:'Generate today\'s ATPP daily briefing' }],
    lastRun:null, lastStatus:null, running:false,
  },
  {
    id:'weekly-strategy', name:'Weekly CEO Planning', emoji:'🎯',
    description:'CEO strategy + content research pipeline every Monday morning.',
    scheduleLabel:'Monday at 7:00 AM', cron:'0 7 * * 1', enabled:true,
    steps:[
      { agentId:1, label:'CEO Strategy', task:'Give me this week\'s top 3 strategic priorities for ATPP. Be specific — revenue, growth, content. What are the highest-leverage moves this week?' },
      { agentId:2, label:'Content Research', task:'Based on the strategic priorities above, find the top 3 trending topics in the UK-to-US / HBCU niche I should create content about this week. Give specific video angles.' },
    ],
    lastRun:null, lastStatus:null, running:false,
  },
  {
    id:'content-pipeline', name:'Full Content Pipeline', emoji:'🎬',
    description:'Research → YouTube script → TikTok scripts. Your full week of content, automated.',
    scheduleLabel:'Tuesday at 9:00 AM', cron:'0 9 * * 2', enabled:true,
    steps:[
      { agentId:2, label:'Content Research', task:'Find the single best video topic for ATPP this week — highest viral potential for UK students or athletes considering HBCUs. Explain the full angle.' },
      { agentId:3, label:'YouTube Agent', task:'Using the research above, write a complete YouTube script. Include hook (first 15s), full body with timestamps, CTA, and thumbnail brief. Sound like Ryan.' },
      { agentId:4, label:'TikTok & Shorts', task:'Using the YouTube script above, create 3 TikTok scripts (45–60 seconds each) with different hooks. Format for vertical storytelling.' },
    ],
    lastRun:null, lastStatus:null, running:false,
  },
  {
    id:'social-calendar', name:'Weekly Social Calendar', emoji:'📅',
    description:'Full week of captions across all platforms, auto-generated every Sunday.',
    scheduleLabel:'Sunday at 8:00 PM', cron:'0 20 * * 0', enabled:true,
    steps:[
      { agentId:7, label:'Social Media Manager', task:'Generate a complete 7-day social media plan for ATPP. Each day: TikTok hook + angle, Instagram caption, Twitter post. Mix content types. ATPP-branded and authentic to Ryan\'s voice.' },
    ],
    lastRun:null, lastStatus:null, running:false,
  },
  {
    id:'friday-analytics', name:'Friday Analytics Review', emoji:'📊',
    description:'End-of-week performance analysis with specific growth recommendations.',
    scheduleLabel:'Friday at 5:00 PM', cron:'0 17 * * 5', enabled:true,
    steps:[
      { agentId:9, label:'Analytics Agent', task:'End of week. Analyse ATPP\'s performance using the business context. What worked? What didn\'t? Top 3 actions for next week. Be specific and data-driven.' },
    ],
    lastRun:null, lastStatus:null, running:false,
  },
  {
    id:'funnel-check', name:'Mid-Week Funnel Check', emoji:'💰',
    description:'Sales funnel review + 2 ready-to-send revenue emails every Wednesday.',
    scheduleLabel:'Wednesday at 10:00 AM', cron:'0 10 * * 3', enabled:false,
    steps:[
      { agentId:5, label:'Sales Funnel', task:'Review ATPP\'s sales funnel. Biggest conversion opportunity this week? Write 2 emails to the list that will drive revenue. Include subject lines and CTAs.' },
    ],
    lastRun:null, lastStatus:null, running:false,
  },
  {
    id:'brand-outreach', name:'Weekly Brand Outreach', emoji:'🤝',
    description:'Auto-drafts brand partnership outreach emails every Monday.',
    scheduleLabel:'Monday at 10:00 AM', cron:'0 10 * * 1', enabled:false,
    steps:[
      { agentId:8, label:'Brand Partnership', task:'Draft 2 brand partnership outreach emails for ATPP. Target brands aligned with UK/international students, NCAA, HBCUs, finance, student lifestyle. Personal, specific, with deliverables + rate range.' },
    ],
    lastRun:null, lastStatus:null, running:false,
  },
  {
    id:'product-brainstorm', name:'Weekly Product Ideas', emoji:'📦',
    description:'3 new digital product ideas auto-generated every Thursday.',
    scheduleLabel:'Thursday at 9:00 AM', cron:'0 9 * * 4', enabled:false,
    steps:[
      { agentId:6, label:'Product Agent', task:'Brainstorm 3 new digital product ideas for ATPP. Each: product name, price point, what\'s included, target buyer, time to build, estimated monthly revenue.' },
    ],
    lastRun:null, lastStatus:null, running:false,
  },
  {
    id:'ceo-monthly', name:'Monthly Business Review', emoji:'🏆',
    description:'Full CEO + Analytics monthly strategy reset on the 1st.',
    scheduleLabel:'1st of every month at 7:00 AM', cron:'0 7 1 * *', enabled:false,
    steps:[
      { agentId:9, label:'Analytics', task:'Full monthly business review for ATPP. Growth trends, revenue, content wins/losses, audience development. Biggest wins and missed opportunities this month?' },
      { agentId:1, label:'CEO Strategy', task:'Based on the monthly analytics above, build a 30-day strategic plan for next month. Revenue targets, content goals, product/launch plans, partnership priorities, #1 focus. Executive action plan format.' },
    ],
    lastRun:null, lastStatus:null, running:false,
  },
  {
    id:'automation-audit', name:'Systems Audit', emoji:'⚡',
    description:'Reviews and upgrades ATPP workflows twice a month.',
    scheduleLabel:'1st & 15th at 11:00 AM', cron:'0 11 1,15 * *', enabled:false,
    steps:[
      { agentId:10, label:'Automation Systems', task:'Audit ATPP\'s current workflows. 3 tasks Ryan does manually that should be automated, 2 tool upgrades to save the most time, 1 priority SOP to document this week. Specific tools and implementation steps.' },
    ],
    lastRun:null, lastStatus:null, running:false,
  },
  {
    id:'morning-health', name:'Morning System Check', emoji:'🛠',
    description:'Daily 8am health scan — reviews overnight automations, flags any failures before the day starts.',
    scheduleLabel:'Every day at 8:00 AM', cron:'0 8 * * *', enabled:true,
    steps:[
      { agentId:11, label:'Morning Health Scan', task:'Run the morning system check. Review the activity log and automation statuses injected above. Identify any failures from the last 12 hours, flag stale memory, and confirm which automations ran overnight. Produce the full health report. Keep it tight — Ryan reads this first thing.' },
    ],
    lastRun:null, lastStatus:null, running:false,
  },
  {
    id:'midday-health', name:'Midday Diagnostic', emoji:'🔍',
    description:'2pm midday check — confirms morning automations completed and catches any new failures.',
    scheduleLabel:'Every day at 2:00 PM', cron:'0 14 * * *', enabled:false,
    steps:[
      { agentId:11, label:'Midday Diagnostic', task:'Run the midday diagnostic. Check what has run since the morning scan, note any new failures or warnings, confirm ecosystem memory is being updated by the running automations. Flag anything that needs fixing before end of day.' },
    ],
    lastRun:null, lastStatus:null, running:false,
  },
  {
    id:'evening-health', name:'End-of-Day System Audit', emoji:'🌙',
    description:'10pm full daily audit — complete health summary with action items for tomorrow.',
    scheduleLabel:'Every day at 10:00 PM', cron:'0 22 * * *', enabled:false,
    steps:[
      { agentId:11, label:'End-of-Day Audit', task:'Run the end-of-day full audit. Review everything that ran today — successes, failures, partial runs. Check all ecosystem memory entries for completeness. Identify any automation that failed more than once today. Produce a prioritised fix list for tomorrow morning. End with a clear system status: HEALTHY, DEGRADED, or ACTION REQUIRED.' },
    ],
    lastRun:null, lastStatus:null, running:false,
  },

  // ── BUSINESS 2: ETSY DIGITAL PRODUCTS ──────────────────────────────────
  {
    id:'etsy-niche-research', name:'Etsy Niche Research', emoji:'🛍',
    description:'Weekly research: top trending niches, competitor analysis, product opportunities.',
    scheduleLabel:'Monday at 8:00 AM', cron:'0 8 * * 1', enabled:false,
    steps:[
      { agentId:12, label:'Etsy Research', task:'Research the top 5 trending Etsy digital product niches right now — productivity templates, student planners, finance spreadsheets, Notion systems, or AI prompts. For each niche: current demand signals, avg price point, competition level, and the #1 product gap. Rank by opportunity. Be specific and data-driven.' },
    ],
    lastRun:null, lastStatus:null, running:false,
  },
  {
    id:'etsy-listings', name:'Etsy Listing Generator', emoji:'📝',
    description:'Auto-generates 3 fully optimised Etsy product listings every week.',
    scheduleLabel:'Wednesday at 9:00 AM', cron:'0 9 * * 3', enabled:false,
    steps:[
      { agentId:12, label:'Etsy Listings', task:'Using the niche research in shared memory, generate 3 complete Etsy digital product listings. For each: SEO-optimised title (max 140 chars), full description (400+ words), 13 keyword tags, price point, product category, what\'s included in the download, and a thumbnail brief. Format ready to copy into Etsy seller dashboard.' },
    ],
    lastRun:null, lastStatus:null, running:false,
  },

  // ── BUSINESS 3: GUMROAD / DIGITAL SALES ────────────────────────────────
  {
    id:'gumroad-product', name:'Gumroad Product Builder', emoji:'💸',
    description:'Creates one ready-to-sell digital product concept per week with full launch plan.',
    scheduleLabel:'Thursday at 10:00 AM', cron:'0 10 * * 4', enabled:false,
    steps:[
      { agentId:13, label:'Product Concept', task:'Create one high-value digital product concept for Gumroad. Include: product name, price ($9–$97), what\'s included (outline every deliverable), target buyer, problem it solves, sales page headline, 3 bullet point benefits, and a simple 7-day launch plan. Make it something I can build in 48 hours.' },
      { agentId:5,  label:'Sales Funnel',    task:'Using the Gumroad product above, build a complete email launch sequence: 5 emails (teaser → launch → value → urgency → close). Each email: subject line, preview text, full body copy, CTA. ATPP brand voice. Designed to convert cold subscribers.' },
    ],
    lastRun:null, lastStatus:null, running:false,
  },

  // ── BUSINESS 4: FACELESS CONTENT NETWORK ────────────────────────────────
  {
    id:'faceless-daily', name:'Faceless Content Daily', emoji:'🎭',
    description:'Generates 3 faceless short-form scripts daily across finance, productivity, and AI.',
    scheduleLabel:'Daily at 7:00 AM', cron:'0 7 * * *', enabled:false,
    steps:[
      { agentId:14, label:'Faceless Scripts', task:'Generate 3 faceless short-form video scripts (45–60 seconds each) for my anonymous content channels. Topics: 1) finance/money, 2) productivity/AI tools, 3) student life/entrepreneurship. Each script: hook (first 5 words must stop the scroll), body, CTA. Format for voiceover — no personal references. High-volume, evergreen content.' },
    ],
    lastRun:null, lastStatus:null, running:false,
  },
  {
    id:'faceless-weekly', name:'Faceless Weekly Strategy', emoji:'🎬',
    description:'Full week of faceless content strategy + repurposing plan every Sunday.',
    scheduleLabel:'Sunday at 7:00 PM', cron:'0 19 * * 0', enabled:false,
    steps:[
      { agentId:2,  label:'Trend Research',    task:'Find the top 5 trending topics this week in: personal finance, productivity hacks, AI tools, and passive income. For each: why it\'s trending, best content angle, estimated virality window. I\'m creating faceless content — no personal brand.' },
      { agentId:14, label:'Faceless Strategy', task:'Based on the trend research above, build a complete 7-day faceless content plan. Each day: platform (TikTok/YouTube Shorts/Instagram Reels), topic, hook, content format (talking head AI, slideshow, text + stock footage), affiliate/monetisation angle. Include repurposing: how each piece becomes 3 platforms.' },
    ],
    lastRun:null, lastStatus:null, running:false,
  },

  // ── CROSS-BUSINESS ORCHESTRATION ────────────────────────────────────────
  {
    id:'holding-review', name:'Holding Company Weekly Review', emoji:'🏢',
    description:'CEO-level review across all 3 businesses every Friday — one report to rule them all.',
    scheduleLabel:'Friday at 6:00 PM', cron:'0 18 * * 5', enabled:false,
    steps:[
      { agentId:9,  label:'Multi-Business Analytics', task:'Generate a cross-business performance report for my holding company: ATPP (content + consulting), Etsy (digital templates), Gumroad (digital products), and the Faceless Network (anonymous content). Use all available context. For each business: what worked this week, current bottleneck, #1 next action. End with total estimated revenue and top priority for next week.' },
      { agentId:1,  label:'CEO Cross-Business Strategy', task:'Based on the multi-business analytics above, build a unified CEO strategy for next week. Allocate effort: what % of time goes to which business and why. Identify the single highest-leverage move across the entire holding company. What should be automated, what should be killed, what should be doubled down on?' },
    ],
    lastRun:null, lastStatus:null, running:false,
  },
];

function loadAutomations() {
  if (!existsSync(AUTOMATIONS_FILE)) {
    writeFileSync(AUTOMATIONS_FILE, JSON.stringify(DEFAULT_AUTOMATIONS, null, 2));
    return JSON.parse(JSON.stringify(DEFAULT_AUTOMATIONS));
  }
  try { return JSON.parse(readFileSync(AUTOMATIONS_FILE, 'utf-8')); }
  catch { return JSON.parse(JSON.stringify(DEFAULT_AUTOMATIONS)); }
}

function saveAutomations(automations) {
  writeFileSync(AUTOMATIONS_FILE, JSON.stringify(automations, null, 2));
}

function migrateDefaultAutomations() {
  const current = loadAutomations();
  const existingIds = new Set(current.map(a => a.id));
  const missing = DEFAULT_AUTOMATIONS.filter(d => !existingIds.has(d.id));
  if (missing.length) {
    saveAutomations([...current, ...missing]);
    console.log(`[AUTO] Migrated ${missing.length} new default automation(s)`);
  }
}

async function runAutomationNow(automationId) {
  const automations = loadAutomations();
  const auto = automations.find(a => a.id === automationId);
  if (!auto) return;

  const runStart = Date.now();
  console.log(`[AUTO] ▶ ${auto.emoji} ${auto.name}`);

  auto.running = true;
  auto.lastStatus = 'running';
  auto.lastRun = new Date().toISOString();
  saveAutomations(automations);

  broadcast('automation:start', { id: auto.id, name: auto.name, emoji: auto.emoji, steps: auto.steps.length });
  logActivity({ type:'automation_start', category:'automation', label:`${auto.emoji} ${auto.name}`, detail:`${auto.steps.length} step${auto.steps.length>1?'s':''}`, automationId });

  let prevOutput = '';
  const ts = new Date().toISOString();
  const runDate = new Date().toLocaleString('en-US', { dateStyle:'medium', timeStyle:'short' });
  let fullLog = `# ${auto.emoji} ${auto.name}\n**Auto-generated:** ${runDate}\n\n---\n\n`;

  try {
    const ctxBlock = loadServerContext();

    const intBlock = buildIntegrationsBlock();
    for (const step of auto.steps) {
      let prompt;
      const chainBlock = prevOutput ? `\n\n## PREVIOUS STEP OUTPUT\n\n${prevOutput}\n` : '';
      const agId = step.agentId;

      if (step.type === 'briefing') {
        const template = readTemplate('daily_briefing.md');
        const today = new Date().toLocaleDateString('en-US', { weekday:'long', year:'numeric', month:'long', day:'numeric' });
        const memBlock = buildMemoryBlock(1);
        prompt = `You are the ATPP AI OS. Generate a daily briefing for Ryan Odita.\n${ctxBlock}${memBlock}${intBlock}\nToday: ${today}\nSchedule: Regular weekday\n\nTemplate:\n${template}\n\nFill in with specific, actionable ATPP content. Use markdown headers for each section.`;
      } else {
        const agentCtx = readAgent(AGENT_FILES[agId]);
        const memBlock = buildMemoryBlock(agId);
        const sysBlock = agId === 11 ? buildSystemDiagnostics() : '';
        prompt = `${agentCtx}${ctxBlock}${memBlock}${intBlock}${sysBlock}${chainBlock}\n\n---\n\n## YOUR CURRENT TASK\n\n${step.task}\n\nRespond as this agent, following all ATPP-specific output formats.`;
      }

      // Update agent status
      if (agId) {
        agentStatus[agId] = { status:'running', task:step.task.slice(0,80), startTime:Date.now(), lastRun:null, duration:null, tasksToday: agentStatus[agId]?.tasksToday||0 };
        broadcast('agent:start', { agentId:agId, name:AGENT_NAMES[agId], icon:AGENT_ICONS[agId], task:step.task.slice(0,80), label:step.label });
        logActivity({ type:'agent_start', category:'agent', label:`${AGENT_ICONS[agId]||'🤖'} ${step.label}`, detail:step.task.slice(0,60)+'…', agentId:agId });
      }

      const stepStart = Date.now();
      console.log(`[AUTO]   → ${step.label}`);
      prevOutput = await runClaudeSync(prompt);
      const stepDuration = Date.now() - stepStart;

      // Write to shared memory
      if (agId && MEMORY_KEYS[agId]) {
        updateMemory(MEMORY_KEYS[agId], prevOutput);
      }

      fullLog += `## ${step.label}\n\n${prevOutput}\n\n---\n\n`;

      // Update agent status
      if (agId) {
        agentStatus[agId] = { status:'completed', task:step.task.slice(0,80), lastRun:new Date().toISOString(), duration:stepDuration, tasksToday:(agentStatus[agId]?.tasksToday||0)+1 };
        broadcast('agent:complete', { agentId:agId, name:AGENT_NAMES[agId], icon:AGENT_ICONS[agId], label:step.label, duration:stepDuration, outputLength:prevOutput.length });
        logActivity({ type:'agent_complete', category:'agent', label:`${AGENT_ICONS[agId]||'🤖'} ${step.label}`, detail:`Done in ${(stepDuration/1000).toFixed(1)}s — ${prevOutput.length} chars`, agentId:agId, duration:stepDuration });
      }
    }

    const dir = join(OUTPUTS_DIR, 'automations');
    mkdirSync(dir, { recursive: true });
    const filename = `${auto.id}_${ts.replace(/[T:.]/g,'-').slice(0,19)}.md`;
    writeFileSync(join(dir, filename), fullLog, 'utf-8');

    const totalDuration = Date.now() - runStart;

    const autos2 = loadAutomations();
    const target = autos2.find(a => a.id === automationId);
    if (target) {
      target.running = false;
      target.lastStatus = 'success';
      target.lastRun = ts;
      target.lastOutput = filename;
      saveAutomations(autos2);
    }

    broadcast('automation:complete', { id:auto.id, name:auto.name, emoji:auto.emoji, duration:totalDuration, filename });
    logActivity({ type:'automation_complete', category:'automation', label:`✅ ${auto.emoji} ${auto.name}`, detail:`Completed in ${(totalDuration/1000).toFixed(0)}s`, automationId, duration:totalDuration });
    console.log(`[AUTO] ✅ ${auto.name} (${(totalDuration/1000).toFixed(0)}s)`);

  } catch (err) {
    const autos2 = loadAutomations();
    const target = autos2.find(a => a.id === automationId);
    if (target) { target.running = false; target.lastStatus = 'error'; target.lastError = err.message; saveAutomations(autos2); }
    broadcast('automation:error', { id:auto.id, name:auto.name, error:err.message });
    logActivity({ type:'automation_error', category:'error', label:`❌ ${auto.emoji} ${auto.name}`, detail:err.message.slice(0,100), automationId });
    console.error(`[AUTO] ❌ ${auto.name}:`, err.message);
  }
}

let cronJobs = {};
function registerCronJobs() {
  Object.values(cronJobs).forEach(j => j.stop());
  cronJobs = {};
  const automations = loadAutomations();
  let n = 0;
  automations.filter(a => a.enabled).forEach(auto => {
    if (!cron.validate(auto.cron)) return;
    cronJobs[auto.id] = cron.schedule(auto.cron, () => {
      broadcast('automation:trigger', { id:auto.id, name:auto.name, emoji:auto.emoji });
      logActivity({ type:'cron_trigger', category:'system', label:`⏰ Cron triggered: ${auto.name}`, detail:auto.scheduleLabel });
      runAutomationNow(auto.id);
    }, { timezone: 'America/New_York' });
    n++;
  });
  console.log(`[AUTO] ${n} cron job(s) active`);
  broadcast('system:cron_registered', { count: n });
}

// ══════════════════════════════════════════════════════════════════════════
//  API — REAL-TIME STREAM
// ══════════════════════════════════════════════════════════════════════════

app.get('/api/stream', (req, res) => {
  sseHeaders(res);

  // Send current state on connect
  res.write(`data: ${JSON.stringify({
    type: 'init',
    memory: loadMemory(),
    activity: loadActivity().slice(0, 60),
    agentStatus,
    automations: loadAutomations(),
  })}\n\n`);

  sseClients.add(res);
  const keepAlive = setInterval(() => { try { res.write(': ping\n\n'); } catch {} }, 25000);
  req.on('close', () => { sseClients.delete(res); clearInterval(keepAlive); });
});

// ══════════════════════════════════════════════════════════════════════════
//  API — INTERACTIVE AGENTS
// ══════════════════════════════════════════════════════════════════════════

app.get('/api/agents', (_req, res) => {
  res.json([
    { id:1,  name:'CEO Strategy',       file:'01_ceo_strategy.md',       desc:'Weekly plans, revenue, growth',   icon:'🎯' },
    { id:2,  name:'Content Research',   file:'02_content_research.md',   desc:'Trends, competitors, ideas',      icon:'🔍' },
    { id:3,  name:'YouTube',            file:'03_youtube.md',            desc:'Scripts, titles, thumbnails',      icon:'🎥' },
    { id:4,  name:'TikTok & Shorts',    file:'04_tiktok_shorts.md',      desc:'Short-form, hooks, repurposing',   icon:'📱' },
    { id:5,  name:'Sales Funnel',       file:'05_sales_funnel.md',       desc:'Leads, emails, conversion',        icon:'💰' },
    { id:6,  name:'Product',            file:'06_product.md',            desc:'Ebooks, courses, pricing',         icon:'📦' },
    { id:7,  name:'Social Media',       file:'07_social_media.md',       desc:'Calendars, captions, posting',     icon:'📣' },
    { id:8,  name:'Brand Partnership',  file:'08_brand_partnership.md',  desc:'Sponsorships, outreach, deals',    icon:'🤝' },
    { id:9,  name:'Analytics',          file:'09_analytics.md',          desc:'KPIs, performance, insights',      icon:'📊' },
    { id:10, name:'Automation Systems', file:'10_automation.md',         desc:'SOPs, tools, workflows',           icon:'⚡' },
    { id:11, name:'System Health',      file:'11_maintenance.md',        desc:'Diagnostics, bug detection, fixes',  icon:'🛠' },
    { id:12, name:'Etsy Store',         file:'12_etsy.md',               desc:'Listings, SEO, pricing, niches',     icon:'🛍' },
    { id:13, name:'Gumroad/Digital',    file:'13_gumroad.md',            desc:'Products, funnels, launch strategy', icon:'💸' },
    { id:14, name:'Faceless Network',   file:'14_faceless.md',           desc:'Scripts, hooks, faceless content',   icon:'🎭' },
  ]);
});

app.post('/api/run', async (req, res) => {
  const { agentId, task, businessContext, chainContext, msgId: clientMsgId } = req.body;
  const agent = AGENT_FILES[agentId];
  if (!agent) return res.status(404).json({ error: 'Agent not found' });

  // ── System prompt (static context, not repeated per turn) ────────────
  const agentCtx   = readAgent(agent);
  const ctxBlock   = buildContextBlock(businessContext);
  const memBlock   = buildMemoryBlock(agentId);
  const intBlock   = buildIntegrationsBlock();
  const crossBlock = buildCrossAgentContext(agentId);
  const sysBlock   = agentId === 11 ? buildSystemDiagnostics() : '';
  const systemPrompt = `${agentCtx}${ctxBlock}${memBlock}${intBlock}${crossBlock}${sysBlock}`;

  // ── Multi-turn messages array ─────────────────────────────────────────
  const thread = getThread(agentId);
  const chainBlock = chainContext ? `[CHAINED FROM PREVIOUS AGENT]\n\n${chainContext}\n\n---\n\n` : '';
  const messages = [
    ...thread.slice(-20).map(m => ({ role: m.role, content: m.content })),
    { role: 'user', content: `${chainBlock}${task}` },
  ];

  const userMsgId = clientMsgId || Date.now().toString();
  agentStatus[agentId] = { status:'running', task:task.slice(0,80), startTime:Date.now(), lastRun:agentStatus[agentId]?.lastRun, duration:null, tasksToday:(agentStatus[agentId]?.tasksToday||0) };
  broadcast('agent:start', { agentId, name:AGENT_NAMES[agentId], icon:AGENT_ICONS[agentId], task:task.slice(0,80) });
  logActivity({ type:'interactive_start', category:'interactive', label:`${AGENT_ICONS[agentId]} ${AGENT_NAMES[agentId]}`, detail:task.slice(0,60)+'…', agentId });
  appendToThread(agentId, 'user', task, { id: userMsgId });

  sseHeaders(res);

  const startTime = Date.now();
  let fullOut = '';
  let thinkingOut = '';

  // ── Helper: stream with thinking (falls back if model doesn't support it)
  const doStream = async () => {
    let inThinking = false;
    const tryThinking = async () => {
      const s = client.messages.stream({
        model: 'claude-opus-4-5',
        max_tokens: 16000,
        thinking: { type: 'enabled', budget_tokens: 8000 },
        system: systemPrompt,
        messages,
      });
      for await (const chunk of s) {
        if (chunk.type === 'content_block_start') {
          inThinking = chunk.content_block?.type === 'thinking';
          if (inThinking) res.write(`data: ${JSON.stringify({ thinkingStart: true })}\n\n`);
        }
        if (chunk.type === 'content_block_stop' && inThinking) {
          inThinking = false;
          res.write(`data: ${JSON.stringify({ thinkingDone: true })}\n\n`);
        }
        if (chunk.type === 'content_block_delta') {
          if (chunk.delta.type === 'thinking_delta') {
            thinkingOut += chunk.delta.thinking;
            res.write(`data: ${JSON.stringify({ thinking: true, text: chunk.delta.thinking })}\n\n`);
          } else if (chunk.delta.type === 'text_delta') {
            fullOut += chunk.delta.text;
            res.write(`data: ${JSON.stringify({ text: chunk.delta.text })}\n\n`);
          }
        }
      }
    };
    try {
      await tryThinking();
    } catch (thinkErr) {
      if (fullOut.length === 0) {
        // Nothing sent yet — retry without thinking
        console.log('[RUN] Falling back to standard mode:', thinkErr.message.slice(0, 80));
        const s2 = client.messages.stream({ model:'claude-opus-4-5', max_tokens:8096, system:systemPrompt, messages });
        for await (const chunk of s2) {
          if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
            fullOut += chunk.delta.text;
            res.write(`data: ${JSON.stringify({ text: chunk.delta.text })}\n\n`);
          }
        }
      } else { throw thinkErr; }
    }
  };

  try {
    await doStream();

    const duration = Date.now() - startTime;
    appendToThread(agentId, 'assistant', fullOut.trim(), {
      id: `${userMsgId}_r`,
      ...(thinkingOut ? { thinking: thinkingOut } : {}),
    });

    agentStatus[agentId] = { status:'completed', task:task.slice(0,80), lastRun:new Date().toISOString(), duration, tasksToday:(agentStatus[agentId]?.tasksToday||0)+1 };
    broadcast('agent:complete', { agentId, name:AGENT_NAMES[agentId], icon:AGENT_ICONS[agentId], duration, outputLength:fullOut.length });
    logActivity({ type:'interactive_complete', category:'interactive', label:`${AGENT_ICONS[agentId]} ${AGENT_NAMES[agentId]}`, detail:`${(duration/1000).toFixed(1)}s — ${fullOut.length} chars`, agentId, duration });
    if (fullOut.trim() && MEMORY_KEYS[agentId]) updateMemory(MEMORY_KEYS[agentId], fullOut.trim());

    // ── Auto-collaboration ──────────────────────────────────────────────
    const collabId = detectCollaboration(fullOut, agentId);
    if (collabId) {
      res.write(`data: ${JSON.stringify({ collabStart: true, agentId: collabId, agentName: AGENT_NAMES[collabId], agentIcon: AGENT_ICONS[collabId] })}\n\n`);
      const collabSys = `${readAgent(AGENT_FILES[collabId])}${ctxBlock}${buildMemoryBlock(collabId)}`;
      const collabPrompt = `The ${AGENT_NAMES[agentId]} agent just responded to Ryan's question: "${task.slice(0,200)}"\n\nTheir response: "${fullOut.slice(0,800)}"\n\nFrom your perspective as ${AGENT_NAMES[collabId]}, add your specific angle in 2–3 tight paragraphs. Be direct and immediately actionable.`;
      let collabOut = '';
      try {
        const cs = client.messages.stream({ model:'claude-opus-4-5', max_tokens:1024, system:collabSys, messages:[{ role:'user', content:collabPrompt }] });
        for await (const chunk of cs) {
          if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
            collabOut += chunk.delta.text;
            res.write(`data: ${JSON.stringify({ collabText: chunk.delta.text })}\n\n`);
          }
        }
        if (collabOut.trim()) appendToThread(collabId, 'assistant', collabOut.trim(), { collab: true });
      } catch (ce) { console.error('[COLLAB]', ce.message); }
      res.write(`data: ${JSON.stringify({ collabDone: true })}\n\n`);
    }

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (err) {
    res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
  }
});

app.post('/api/briefing', (req, res) => {
  const { context, schedule, businessContext } = req.body;
  const template = readTemplate('daily_briefing.md');
  const today = new Date().toLocaleDateString('en-US', { weekday:'long', year:'numeric', month:'long', day:'numeric' });
  const prompt = `You are the ATPP AI OS. Generate a daily briefing for Ryan Odita.\n${buildContextBlock(businessContext)}\nToday: ${today}\nSchedule: ${schedule||'Regular day'}\nContext: ${context||'None'}\n\nTemplate:\n${template}\n\nFill in with specific, actionable ATPP content. Markdown headers: ## Morning Headline, ## Priority Tasks, ## Content Actions, ## Business Actions, ## Metrics to Watch`;
  sseHeaders(res);
  runClaude(res, prompt);
});

app.post('/api/audit', (req, res) => {
  const { ytViews, ttViews, emailSubs, revenue, notable, businessContext } = req.body;
  const template = readTemplate('weekly_audit.md');
  const weekEnding = new Date().toLocaleDateString('en-US', { year:'numeric', month:'long', day:'numeric' });
  const prompt = `You are the ATPP AI OS CEO and Analytics Agent.\n${buildContextBlock(businessContext)}\nWeek ending: ${weekEnding}\nYouTube views: ${ytViews||'N/A'}, TikTok: ${ttViews||'N/A'}, Emails: ${emailSubs||'N/A'}, Revenue: $${revenue||'N/A'}, Notable: ${notable||'None'}\n\nTemplate:\n${template}\n\nSpecific analysis and actionable recommendations.`;
  sseHeaders(res);
  runClaude(res, prompt);
});

app.post('/api/calendar', (req, res) => {
  const { theme, businessContext } = req.body;
  const prompt = `You are the ATPP Social Media Manager. Generate a 7-day content calendar.\n${buildContextBlock(businessContext)}\nTheme: ${theme||'General ATPP content'}\n\nFormat:\n\n### MONDAY\nTikTok: [hook]\nYouTube: [idea]\nInstagram: [caption]\nTwitter: [tweet]\nEmail: [subject]\n\nRepeat TUESDAY–SUNDAY. ATPP-branded.`;
  sseHeaders(res);
  runClaude(res, prompt);
});

app.post('/api/save', (req, res) => {
  const { content, agentId, label } = req.body;
  const timestamp = new Date().toISOString().replace(/[T:]/g,'-').slice(0,16);
  const subdir = OUTPUT_SUBDIRS[agentId] || 'strategies';
  const dir = join(OUTPUTS_DIR, subdir);
  mkdirSync(dir, { recursive: true });
  const filename = `${(label||`agent_${agentId}`).replace(/[^a-z0-9_-]/gi,'_')}_${timestamp}.md`;
  writeFileSync(join(dir, filename), content, 'utf-8');
  res.json({ success:true, filename, path:`outputs/${subdir}/${filename}` });
});

app.post('/api/context', (req, res) => {
  writeFileSync(CONTEXT_FILE, JSON.stringify(req.body), 'utf-8');
  // Sync to CLAUDE.md so CLI runs are also personalised
  try {
    const ctx = req.body;
    const today = new Date().toLocaleDateString('en-US', { weekday:'long', year:'numeric', month:'long', day:'numeric' });
    const lines = [
      `Date: ${today}`,
      ctx.ytSubs      ? `YouTube subscribers: ${Number(ctx.ytSubs).toLocaleString()}${ctx.ytViews ? ` (${Number(ctx.ytViews).toLocaleString()} views this week)` : ''}` : null,
      ctx.ttFollowers ? `TikTok followers: ${Number(ctx.ttFollowers).toLocaleString()}${ctx.ttViews ? ` (${Number(ctx.ttViews).toLocaleString()} views this week)` : ''}` : null,
      ctx.emailList   ? `Email list size: ${Number(ctx.emailList).toLocaleString()}` : null,
      ctx.revenue     ? `Monthly revenue: $${Number(ctx.revenue).toLocaleString()}` : null,
      ctx.products    ? `Active products: ${ctx.products}` : null,
      ctx.campaign    ? `Current campaign: ${ctx.campaign}` : null,
      ctx.topContent  ? `Top performing content: ${ctx.topContent}` : null,
      ctx.nextLaunch  ? `Next product launch: ${ctx.nextLaunch}` : null,
      ctx.priority    ? `Priority this week: ${ctx.priority}` : null,
    ].filter(Boolean).join('\n');
    const claudeMdPath = join(__dirname, 'CLAUDE.md');
    if (existsSync(claudeMdPath)) {
      let md = readFileSync(claudeMdPath, 'utf-8');
      md = md.replace(
        /## CURRENT BUSINESS CONTEXT[\s\S]*?```[\s\S]*?```/,
        `## CURRENT BUSINESS CONTEXT (Last synced: ${new Date().toISOString().slice(0,10)})\n\n\`\`\`\n${lines}\n\`\`\``
      );
      writeFileSync(claudeMdPath, md, 'utf-8');
    }
  } catch {}
  broadcast('system:context_updated', { ts: new Date().toISOString() });
  res.json({ success: true });
});

// ══════════════════════════════════════════════════════════════════════════
//  API — AUTOMATIONS
// ══════════════════════════════════════════════════════════════════════════

app.get('/api/automations', (_req, res) => res.json(loadAutomations()));

app.post('/api/automations', (req, res) => {
  const automations = loadAutomations();
  const n = { ...req.body, id:`custom_${Date.now()}`, lastRun:null, lastStatus:null, running:false };
  automations.push(n);
  saveAutomations(automations);
  registerCronJobs();
  res.json(n);
});

app.put('/api/automations/:id', (req, res) => {
  const automations = loadAutomations();
  const idx = automations.findIndex(a => a.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error:'Not found' });
  automations[idx] = { ...automations[idx], ...req.body, running:automations[idx].running };
  saveAutomations(automations);
  registerCronJobs();
  broadcast('automations:updated', {});
  res.json(automations[idx]);
});

app.delete('/api/automations/:id', (req, res) => {
  let automations = loadAutomations().filter(a => a.id !== req.params.id);
  saveAutomations(automations);
  registerCronJobs();
  res.json({ success: true });
});

app.post('/api/automations/:id/run', (req, res) => {
  res.json({ started: true });
  runAutomationNow(req.params.id);
});

app.get('/api/automations/:id/output', (req, res) => {
  const auto = loadAutomations().find(a => a.id === req.params.id);
  if (!auto?.lastOutput) return res.status(404).json({ error:'No output yet' });
  const fp = join(OUTPUTS_DIR, 'automations', auto.lastOutput);
  if (!existsSync(fp)) return res.status(404).json({ error:'File not found' });
  res.json({ content: readFileSync(fp, 'utf-8'), filename: auto.lastOutput });
});

// ══════════════════════════════════════════════════════════════════════════
//  API — COMMAND CENTER DATA
// ══════════════════════════════════════════════════════════════════════════

app.get('/api/memory', (_req, res) => res.json(loadMemory()));

app.delete('/api/memory/:key', (req, res) => {
  const mem = loadMemory();
  delete mem[req.params.key];
  writeFileSync(MEMORY_FILE, JSON.stringify(mem, null, 2));
  res.json({ success: true });
});

app.get('/api/activity', (req, res) => {
  const all = loadActivity();
  const limit = parseInt(req.query.limit) || 100;
  res.json(all.slice(0, limit));
});

app.delete('/api/activity', (_req, res) => {
  writeFileSync(ACTIVITY_FILE, '[]');
  res.json({ success: true });
});

app.get('/api/status', (_req, res) => {
  const activity = loadActivity();
  const todayStr = new Date().toDateString();
  const todayRuns = activity.filter(a => new Date(a.ts).toDateString() === todayStr).length;
  const weekAgo = Date.now() - 7 * 86400000;
  const weekRuns = activity.filter(a => new Date(a.ts) > weekAgo).length;
  const automations = loadAutomations();
  const ctx = existsSync(CONTEXT_FILE) ? JSON.parse(readFileSync(CONTEXT_FILE,'utf-8')) : {};
  res.json({ todayRuns, weekRuns, agentStatus, activeAutomations: automations.filter(a=>a.enabled).length, totalAutomations: automations.length, revenue: ctx.revenue||0, uptime: process.uptime() });
});

// ══════════════════════════════════════════════════════════════════════════
//  API — INTEGRATIONS
// ══════════════════════════════════════════════════════════════════════════

// GET /api/integrations — return all stored integrations (secrets included
// so the frontend can pre-fill masked fields on reload)
app.get('/api/integrations', (_req, res) => res.json(loadIntegrations()));

// POST /api/integrations — save / update one platform credential set
// Body: { platformId: "youtube", data: { apiKey: "...", channelId: "..." } }
app.post('/api/integrations', (req, res) => {
  const { platformId, data } = req.body;
  if (!platformId) return res.status(400).json({ error: 'platformId required' });
  if (!data || typeof data !== 'object') return res.status(400).json({ error: 'data object required' });

  const integrations = loadIntegrations();
  integrations[platformId] = {
    ...data,
    connectedAt: integrations[platformId]?.connectedAt || new Date().toISOString(),
    updatedAt:   new Date().toISOString(),
  };
  saveIntegrations(integrations);

  broadcast('integrations:updated', { platformId, action: 'connect' });
  logActivity({
    type: 'integration_connected',
    category: 'system',
    label: `🔌 ${platformId.charAt(0).toUpperCase() + platformId.slice(1)} connected`,
    detail: 'Integration credentials saved',
  });
  res.json({ success: true, platformId });
});

// DELETE /api/integrations/:platformId — remove credentials for one platform
app.delete('/api/integrations/:platformId', (req, res) => {
  const integrations = loadIntegrations();
  if (!integrations[req.params.platformId]) return res.status(404).json({ error: 'Not found' });
  delete integrations[req.params.platformId];
  saveIntegrations(integrations);

  broadcast('integrations:updated', { platformId: req.params.platformId, action: 'disconnect' });
  logActivity({
    type: 'integration_disconnected',
    category: 'system',
    label: `🔌 ${req.params.platformId} disconnected`,
    detail: 'Integration credentials removed',
  });
  res.json({ success: true });
});

// ══════════════════════════════════════════════════════════════════════════
//  API — CONVERSATIONS
// ══════════════════════════════════════════════════════════════════════════

// GET  /api/conversations/:agentId  — load thread for an agent
app.get('/api/conversations/:agentId', (req, res) => {
  res.json(getThread(parseInt(req.params.agentId)));
});

// DELETE /api/conversations/:agentId — clear an agent's thread
app.delete('/api/conversations/:agentId', (req, res) => {
  const convs = loadConversations();
  delete convs[req.params.agentId];
  saveConversations(convs);
  broadcast('conversation:cleared', { agentId: parseInt(req.params.agentId) });
  res.json({ success: true });
});

// GET /api/conversations — summary of all threads (count per agent)
app.get('/api/conversations', (_req, res) => {
  const convs = loadConversations();
  const summary = {};
  Object.entries(convs).forEach(([id, msgs]) => { summary[id] = msgs.length; });
  res.json(summary);
});

// ══════════════════════════════════════════════════════════════════════════
//  STARTUP
// ══════════════════════════════════════════════════════════════════════════
const PORT = 3000;

const server = app.listen(PORT, () => {
  console.log(`\n  ╔══════════════════════════════════════════════╗`);
  console.log(`  ║   ATPP AI OS — Autonomous Command Center    ║`);
  console.log(`  ║   http://localhost:${PORT}                    ║`);
  console.log(`  ╚══════════════════════════════════════════════╝\n`);
  migrateDefaultAutomations();
  registerCronJobs();
  logActivity({ type:'system_start', category:'system', label:'🚀 ATPP AI OS started', detail:`${loadAutomations().filter(a=>a.enabled).length} automations active` });
  broadcast('system:online', { ts: new Date().toISOString() });
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n  ❌  Port ${PORT} is already in use.`);
    console.error(`  Run this to find and kill it:`);
    console.error(`  netstat -ano | findstr :${PORT}`);
    console.error(`  taskkill /PID <PID> /F\n`);
    process.exit(1);
  } else {
    throw err;
  }
});
