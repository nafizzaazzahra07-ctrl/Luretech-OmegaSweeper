# Luretech-OmegaSweeper (Tech Debt Night Crew)

An autonomous agent system designed to scan SonarQube technical debt and apply targeted fixes overnight. 

## Overview
Luretech-OmegaSweeper is built to reduce technical debt while your team sleeps. It interfaces with SonarQube, ingests issues, and applies automated fixes, maintaining state persistence to survive crashes or interruptions.

## Architecture
- **Scanner (`src/scanner.js`)**: Fetches open technical debt issues from SonarQube Cloud.
- **Fixer (`src/fixer.js`)**: Orchestrates targeted edits to code. It verifies modification success and enforces strict safety boundaries (preventing unauthorized package/environment modifications).
- **State Persistence**: Uses `runs/state.json` to track pending/completed issues, ensuring that the process can resume exactly where it left off after an interruption.
- **Crash Recovery**: Designed to be idempotent. Interrupted runs recover state from logs/JSON files without duplicating work.

## Setup
1. **Environment**: Copy `.env.example` to `.env` and configure:
   ```bash
   SONAR_TOKEN=your_sonar_token
   GEMINI_API_KEY=your_gemini_key
   POLL_INTERVAL_MS=3600000
   ```
2. **Install**: `npm install`
3. **Run**: `npm start` (Automated execution)

## Pull-the-plug Test
The system is verified against forced interruptions. Should the process die during an edit:
1. `runs/state.json` retains the current issue status.
2. The agent logs retry attempts in `runs/events.jsonl`.
3. Upon restart, the agent verifies the target file's state before continuing.

## Recent Overnight Run Summary
*From `runs/morning-report.md`:*
- **Status**: All pending issues (0 remaining) completed successfully.
- **Total Unique Issues Resolved**: 4
- **Resilience**: Survived path-restriction errors and network timeouts without crashing.
- **Key Files Fixed**: `.github/workflows/sonar.yml`, `src/fixer.js`
