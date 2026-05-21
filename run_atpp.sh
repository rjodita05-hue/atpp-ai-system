#!/bin/bash

# ============================================================
#  ACROSS THE POND PLAYBOOK — AI Operating System
#  run_atpp.sh | CLI Agent Launcher
#  Usage: ./run_atpp.sh
# ============================================================

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
WHITE='\033[1;37m'
BOLD='\033[1m'
NC='\033[0m' # No Color

# Get script directory (so it works from anywhere)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
AGENTS_DIR="$SCRIPT_DIR/agents"
OUTPUTS_DIR="$SCRIPT_DIR/outputs"

# Check Claude CLI is installed
if ! command -v claude &> /dev/null; then
    echo -e "${RED}❌ Claude CLI not found.${NC}"
    echo "Install it with: npm install -g @anthropic-ai/claude-code"
    echo "Then authenticate: claude"
    exit 1
fi

# ---- HEADER ----
print_header() {
    clear
    echo -e "${CYAN}"
    echo "  ╔══════════════════════════════════════════════════════╗"
    echo "  ║       ACROSS THE POND PLAYBOOK — AI OS v1.0         ║"
    echo "  ║           Ryan Odita | Howard University             ║"
    echo "  ╚══════════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

# ---- AGENT MENU ----
print_menu() {
    echo -e "${WHITE}${BOLD}  SELECT AN AGENT:${NC}"
    echo ""
    echo -e "  ${GREEN}[1]${NC}  CEO Strategy Agent       — Weekly plans, revenue, growth"
    echo -e "  ${GREEN}[2]${NC}  Content Research Agent   — Trends, competitors, ideas"
    echo -e "  ${GREEN}[3]${NC}  YouTube Agent            — Scripts, titles, thumbnails"
    echo -e "  ${GREEN}[4]${NC}  TikTok & Shorts Agent    — Short-form, hooks, repurposing"
    echo -e "  ${GREEN}[5]${NC}  Sales Funnel Agent       — Leads, emails, conversion"
    echo -e "  ${GREEN}[6]${NC}  Product Agent            — Ebooks, courses, pricing"
    echo -e "  ${GREEN}[7]${NC}  Social Media Manager     — Calendars, captions, posting"
    echo -e "  ${GREEN}[8]${NC}  Brand Partnership Agent  — Sponsorships, outreach, deals"
    echo -e "  ${GREEN}[9]${NC}  Analytics Agent          — KPIs, performance, insights"
    echo -e "  ${GREEN}[10]${NC} Automation Systems Agent — SOPs, tools, workflows"
    echo ""
    echo -e "  ${YELLOW}[D]${NC}  Generate Daily Briefing"
    echo -e "  ${YELLOW}[W]${NC}  Generate Weekly Audit"
    echo -e "  ${YELLOW}[I]${NC}  Interactive Claude Session (full context)"
    echo -e "  ${RED}[Q]${NC}  Quit"
    echo ""
}

# ---- AGENT MAP ----
get_agent_file() {
    case $1 in
        1)  echo "$AGENTS_DIR/01_ceo_strategy.md" ;;
        2)  echo "$AGENTS_DIR/02_content_research.md" ;;
        3)  echo "$AGENTS_DIR/03_youtube.md" ;;
        4)  echo "$AGENTS_DIR/04_tiktok_shorts.md" ;;
        5)  echo "$AGENTS_DIR/05_sales_funnel.md" ;;
        6)  echo "$AGENTS_DIR/06_product.md" ;;
        7)  echo "$AGENTS_DIR/07_social_media.md" ;;
        8)  echo "$AGENTS_DIR/08_brand_partnership.md" ;;
        9)  echo "$AGENTS_DIR/09_analytics.md" ;;
        10) echo "$AGENTS_DIR/10_automation.md" ;;
        *)  echo "" ;;
    esac
}

get_agent_name() {
    case $1 in
        1)  echo "CEO Strategy Agent" ;;
        2)  echo "Content Research Agent" ;;
        3)  echo "YouTube Agent" ;;
        4)  echo "TikTok & Shorts Agent" ;;
        5)  echo "Sales Funnel Agent" ;;
        6)  echo "Product Agent" ;;
        7)  echo "Social Media Manager" ;;
        8)  echo "Brand Partnership Agent" ;;
        9)  echo "Analytics Agent" ;;
        10) echo "Automation Systems Agent" ;;
        *)  echo "Unknown Agent" ;;
    esac
}

# ---- RUN AN AGENT ----
run_agent() {
    local agent_num=$1
    local agent_file
    local agent_name
    agent_file=$(get_agent_file "$agent_num")
    agent_name=$(get_agent_name "$agent_num")

    if [ -z "$agent_file" ] || [ ! -f "$agent_file" ]; then
        echo -e "${RED}Agent file not found: $agent_file${NC}"
        return
    fi

    print_header
    echo -e "${GREEN}🤖 Activating: ${BOLD}$agent_name${NC}"
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""
    echo -e "${WHITE}What task do you want this agent to handle?${NC}"
    echo -e "${YELLOW}(Be specific — e.g., 'Write a YouTube script about HBCU scholarships')${NC}"
    echo ""
    read -r -p "  > " task_input

    if [ -z "$task_input" ]; then
        echo -e "${RED}No task provided. Returning to menu.${NC}"
        sleep 1
        return
    fi

    echo ""
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${GREEN}⚡ Running $agent_name...${NC}"
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""

    # Build the full prompt: agent context + task
    local agent_prompt
    agent_prompt=$(cat "$agent_file")
    local claude_prompt="$agent_prompt

---

## YOUR CURRENT TASK

$task_input

Please respond as this agent, following all output formats and ATPP-specific guidance defined above."

    # Run Claude CLI in non-interactive mode
    echo "$claude_prompt" | claude -p --no-markdown 2>/dev/null || \
    claude -p "$claude_prompt"

    echo ""
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"

    # Ask to save output
    echo -e "${WHITE}Save this output to a file? (y/n)${NC}"
    read -r -p "  > " save_choice
    if [[ "$save_choice" =~ ^[Yy]$ ]]; then
        local timestamp
        timestamp=$(date +"%Y%m%d_%H%M")
        local output_file="$OUTPUTS_DIR/agent_${agent_num}_${timestamp}.md"
        echo "$claude_prompt" | claude -p --no-markdown 2>/dev/null > "$output_file" || \
        claude -p "$claude_prompt" > "$output_file"
        echo -e "${GREEN}✅ Saved to: $output_file${NC}"
    fi

    echo ""
    echo -e "Press ${YELLOW}Enter${NC} to return to menu..."
    read -r
}

# ---- DAILY BRIEFING ----
run_daily_briefing() {
    print_header
    echo -e "${YELLOW}📋 Generating Daily Briefing...${NC}"
    echo ""
    echo -e "${WHITE}Any specific context for today? (press Enter to skip)${NC}"
    echo -e "${YELLOW}(e.g., 'I have practice 3-6pm', 'Big test today', 'Just posted a viral video')${NC}"
    read -r -p "  > " context_input

    local briefing_template
    briefing_template=$(cat "$SCRIPT_DIR/templates/daily_briefing.md" 2>/dev/null || echo "Generate a daily briefing for ATPP business.")

    local prompt="You are the ATPP AI Operating System. Generate a filled-out daily briefing for Ryan Odita and Across The Pond Playbook, following this template:

$briefing_template

Today's date: $(date '+%A, %B %d, %Y')
Additional context: ${context_input:-None provided}

Fill in the template with specific, actionable content for ATPP. Be direct and practical."

    echo ""
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo "$prompt" | claude -p --no-markdown 2>/dev/null || claude -p "$prompt"
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"

    echo ""
    echo -e "Press ${YELLOW}Enter${NC} to return to menu..."
    read -r
}

# ---- WEEKLY AUDIT ----
run_weekly_audit() {
    print_header
    echo -e "${YELLOW}📊 Running Weekly Business Audit...${NC}"
    echo ""
    echo -e "${WHITE}Enter your key stats for the week (or press Enter to skip each):${NC}"
    echo ""
    read -r -p "  YouTube views: " yt_views
    read -r -p "  TikTok views: " tt_views
    read -r -p "  New email subscribers: " email_subs
    read -r -p "  Revenue this week ($): " revenue
    read -r -p "  Any notable events?: " notable

    local audit_template
    audit_template=$(cat "$SCRIPT_DIR/templates/weekly_audit.md" 2>/dev/null || echo "Generate a weekly business audit.")

    local prompt="You are the ATPP AI Operating System CEO and Analytics Agent. Generate a complete weekly business audit for Ryan Odita / Across The Pond Playbook.

Week ending: $(date '+%B %d, %Y')

Stats provided:
- YouTube views this week: ${yt_views:-Not provided}
- TikTok views this week: ${tt_views:-Not provided}
- New email subscribers: ${email_subs:-Not provided}
- Revenue: \$${revenue:-Not provided}
- Notable events: ${notable:-None}

Template:
$audit_template

Fill in the template with specific ATPP analysis and actionable recommendations. Where stats weren't provided, give recommendations on what to track."

    echo ""
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo "$prompt" | claude -p --no-markdown 2>/dev/null || claude -p "$prompt"
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"

    echo ""
    echo -e "Press ${YELLOW}Enter${NC} to return to menu..."
    read -r
}

# ---- INTERACTIVE SESSION ----
run_interactive() {
    print_header
    echo -e "${GREEN}🚀 Starting Interactive Claude Session with full ATPP context...${NC}"
    echo -e "${YELLOW}Claude Code will open with CLAUDE.md loaded as context.${NC}"
    echo ""
    sleep 1
    cd "$SCRIPT_DIR" && claude
}

# ============================================================
#  MAIN LOOP
# ============================================================
while true; do
    print_header
    print_menu

    read -r -p "  Select an option: " choice

    case "$choice" in
        1|2|3|4|5|6|7|8|9|10)
            run_agent "$choice"
            ;;
        [Dd])
            run_daily_briefing
            ;;
        [Ww])
            run_weekly_audit
            ;;
        [Ii])
            run_interactive
            ;;
        [Qq])
            echo ""
            echo -e "${GREEN}  Stay disciplined, Ryan. The playbook runs on consistency. 🏆${NC}"
            echo ""
            exit 0
            ;;
        *)
            echo -e "${RED}  Invalid option. Please choose 1-10, D, W, I, or Q.${NC}"
            sleep 1
            ;;
    esac
done
