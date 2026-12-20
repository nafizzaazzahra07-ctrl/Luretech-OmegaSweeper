# Tech Debt Night Crew

An automated agent crew for Luretech-OmegaSweeper that scans SonarQube Cloud for technical debt and fixes it.

## Setup

1. Copy `.env.example` to `.env` and fill in the required tokens.
2. Install dependencies: `npm install`
3. Run the crew: `npm start`

## Pull-the-plug Test

If the process is interrupted, `runs/state.json` ensures it resumes from the last processed item without duplication.
