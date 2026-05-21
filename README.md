# ATPP AI Operating System
## Across The Pond Playbook — Setup Guide

**Built for:** Ryan Odita | Howard University | NCAA D1 Athlete | Economist
**Version:** 1.0
**System:** 10-Agent AI OS running on Claude Code CLI

---

## What This Is

A complete AI business operating system for Across The Pond Playbook (ATPP). Ten specialized agents — CEO strategy, content creation, YouTube, TikTok, sales funnels, products, social media, brand partnerships, analytics, and automation — all accessible from your terminal with a single command.

You run it like a business. You ask agents for specific outputs. They respond with ATPP-specific, immediately usable content.

---

## Prerequisites

You need two things installed:

**1. Node.js (v18+)**
Download from nodejs.org or install via Homebrew:
```bash
brew install node
```

**2. Claude Code CLI**
```bash
npm install -g @anthropic-ai/claude-code
```

Authenticate on first run:
```bash
claude
```
This will open a browser to authenticate with your Anthropic account. Complete authentication once — it persists.

You need an active Claude subscription (Pro or above recommended for heavy use).

---

## Installation

**Step 1: Download or clone this project**

If you received this as a folder, move it somewhere permanent on your computer:
```bash
mv atpp-ai-system ~/Documents/atpp-ai-system
```

**Step 2: Navigate to the project folder**
```bash
cd ~/Documents/atpp-ai-system
```

**Step 3: Make the launcher executable**
```bash
chmod +x run_atpp.sh
```

**Step 4: Run it**
```bash
./run_atpp.sh
```

That's it. The CLI menu will appear.

---

## Project Structure

```
atpp-ai-system/
├── CLAUDE.md                   Master config (auto-loads in Claude Code sessions)
├── README.md                   This file
├── run_atpp.sh                 CLI launcher — your daily driver
│
├── agents/                     The 10 AI agents
│   ├── 01_ceo_strategy.md      CEO Strategy — weekly planning, revenue, growth
│   ├── 02_content_research.md  Content Research — trends, competitors, ideas
│   ├── 03_youtube.md           YouTube — scripts, titles, thumbnails
│   ├── 04_tiktok_shorts.md     TikTok & Shorts — hooks, scripts, repurposing
│   ├── 05_sales_funnel.md      Sales Funnel — lead magnets, emails, conversion
│   ├── 06_product.md           Product — ebooks, courses, pricing
│   ├── 07_social_media.md      Social Media — calendars, captions, engagement
│   ├── 08_brand_partnership.md Brand Partnership — outreach, proposals, deals
│   ├── 09_analytics.md         Analytics — KPIs, performance, optimization
│   └── 10_automation.md        Automation — SOPs, tools, workflows
│
├── templates/
│   ├── daily_briefing.md       Daily OS output template
│   └── weekly_audit.md         Weekly business audit template
│
└── outputs/                    Generated content saves here
    ├── scripts/
    ├── captions/
    ├── emails/
    └── strategies/
```

---

## How to Use Each Day

### Morning Routine (5 minutes)
```bash
cd ~/Documents/atpp-ai-system
./run_atpp.sh
# Select [D] — Daily Briefing
```

This generates your priority task list for the day based on where the business is.

### Content Creation (as needed)
```bash
./run_atpp.sh
# Select [3] for YouTube, [4] for TikTok/Shorts
# Tell the agent what you need: "Write a TikTok script about culture shock in the US"
```

### Weekly Review (Fridays, 30 minutes)
```bash
./run_atpp.sh
# Select [W] — Weekly Audit
# Enter your stats when prompted
```

### Strategic Planning (Mondays)
```bash
./run_atpp.sh
# Select [1] — CEO Strategy Agent
# Ask: "Give me this week's strategic priorities"
```

---

## Running Agents Directly (Advanced)

You can run agents without the menu using the Claude CLI directly:

```bash
# Run a specific agent with a task
claude -p "$(cat agents/03_youtube.md)

YOUR TASK: Write a full YouTube script about getting recruited to an HBCU as a UK athlete."
```

Save output to a file:
```bash
claude -p "$(cat agents/04_tiktok_shorts.md)

YOUR TASK: Write 5 TikTok hooks about UK culture shock in the US." > outputs/scripts/tiktok_hooks.md
```

---

## Interactive Claude Code Session

For longer, multi-turn conversations with full ATPP context:

```bash
cd ~/Documents/atpp-ai-system
claude
```

Claude Code will automatically load `CLAUDE.md` as context. You can then reference any agent:

```
Read agents/08_brand_partnership.md and write an outreach email to Wise for a sponsorship partnership.
```

Or chain agents:

```
First read agents/02_content_research.md and identify 3 trending topics this week.
Then read agents/03_youtube.md and write a script for the top trending topic.
```

---

## Updating Your Business Context

Every week, update the **CURRENT BUSINESS CONTEXT** section in `CLAUDE.md`:

```markdown
## CURRENT BUSINESS CONTEXT
Date: [TODAY'S DATE]
YouTube subscribers: [X]
TikTok followers: [X]
Email list size: [X]
Monthly revenue: $[X]
Active products: [list]
Current campaign: [describe]
Top performing content: [title + views]
Next product launch: [product + date]
Priority this week: [one sentence]
```

This makes every agent's output more accurate and relevant.

---

## Best Practices

**Batch your agent runs.** Rather than opening the system every time you need a caption, set aside 30 minutes on Sunday to batch: run the Social Media Manager agent to generate a full week of captions, then schedule them all in Buffer.

**Be specific with your task inputs.** The more specific you are, the better the output:

Bad: "Write a TikTok"
Good: "Write a 45-second TikTok script in the 'Nobody told me this' format about how UK students are surprised by US financial aid vs. UK student loans"

**Save your best outputs.** When an agent generates something great, save it. The system will prompt you. Build a library of templates over time.

**Run the weekly audit religiously.** The analytics agent is only as good as the data you give it. Even rough numbers (estimated views, rough revenue) are better than nothing.

**Update CLAUDE.md weekly.** Fresh context = sharper outputs.

---

## Troubleshooting

**"claude: command not found"**
Claude Code isn't installed or isn't in your PATH.
```bash
npm install -g @anthropic-ai/claude-code
# If still not found after install:
export PATH="$PATH:$(npm bin -g)"
```

**"Authentication required"**
Run `claude` once interactively to authenticate, then run `./run_atpp.sh` again.

**Slow outputs**
Claude processes long agent prompts — longer agents (YouTube, Sales Funnel) take 30-60 seconds. This is normal.

**Output is too generic**
Add more ATPP-specific context to your task input. Reference Ryan's background, a specific audience segment, or a real situation.

---

## Expanding the System

**Adding a new agent:** Create a new `.md` file in `agents/` following the existing format. Add it to the menu in `run_atpp.sh` (agents 11, 12, etc.).

**Connecting to tools:** As ATPP grows, connect agents to real data by piping outputs into Zapier, Make, or Notion automations. The system is designed to be extended.

**Building a team:** When Ryan hires an editor or community manager, give them the relevant agent files as their SOP reference. The agents describe exactly what good output looks like for ATPP.

---

## The System in One Sentence

Every day Ryan has football, class, and a business to run — the ATPP AI OS makes sure the business doesn't fall behind while he's on the field.

---

*ATPP AI OS v1.0 — Built for Ryan Odita — Across The Pond Playbook*
*"You built something real. Now let the system run it."*
