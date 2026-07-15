# bf-confkit — instructions for Claude

This folder is bf-confkit: an operating system for team conference attendance.
Three pieces: `conf-playbook/` (the framework), `conf-skills/` (three planning
skills), `conf-bot/` (a deployable Slack concierge).

## If the user says "go", "init", "setup", or "set me up"

They want the guided conf-bot setup. Read `conf-bot/SETUP.md` and follow it as
a wizard script, exactly as written — it detects existing state and resumes.
Assume the user may be non-technical: you edit all files, they answer questions.

## Routing other requests

- "Who should we send / is this conference worth it" → `conf-skills/attendance-strategy/SKILL.md`
- "The agenda dropped / plan session coverage" → `conf-skills/coverage-map/SKILL.md`
- "Prep for the trip / run the debrief" → `conf-skills/execution-and-debrief/SKILL.md`
- "Make the agent know our company/team" → `conf-bot/enrich-agent-context/SKILL.md`
- "What is this?" → summarize `README.md`, offer the wizard

Each skill references `conf-playbook/framework.md` — read it for principles
before advising on strategy questions.

## House rules

- Never commit secrets to files in this repo; env vars only (see `conf-bot/.env.example`)
- `conf-bot/concierge.config.ts` is the single file users edit — keep it that way
- Scheduled behaviors gate on event dates; user-invoked behaviors never do
- The public template ships with empty `roster`/`firmContext` — real names and
  firm strategy belong only in a user's private deployment
