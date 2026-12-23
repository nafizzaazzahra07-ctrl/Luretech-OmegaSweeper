import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";
import { scan } from "./scanner.js";
import { fixNext } from "./fixer.js";

const POLL_INTERVAL = Number.parseInt(process.env.POLL_INTERVAL_MS || "600000");

function logEvent(data) {
    if (!fs.existsSync("runs")) fs.mkdirSync("runs", { recursive: true });
    const entry = typeof data === 'string' ? { timestamp: new Date().toISOString(), event: data } : { timestamp: new Date().toISOString(), ...data };
    fs.appendFileSync(path.join("runs", "events.jsonl"), JSON.stringify(entry) + "\n");
}

export { logEvent, main };

function updateMorningReport() {
    if (!fs.existsSync("runs")) fs.mkdirSync("runs", { recursive: true });
    const state = JSON.parse(fs.readFileSync("runs/state.json", "utf-8"));
    const report = `# Morning Report
- Start Time: ${new Date().toISOString()}
- Last Updated: ${new Date().toISOString()}
- Total Completed Issues: ${state.completed.length}
- Pending Issues Remaining: ${state.pending.length}
`;
    fs.writeFileSync("runs/morning-report.md", report);
}

async function main() {
    console.log("Tech Debt Night Crew starting...");
    logEvent("agent started");
    
    let running = true;
    while (running) {
        try {
            logEvent("scanning issues");
            await scan();
            logEvent("starting fix process");
            const fixed = await fixNext();
            if (!fixed) running = false;
            updateMorningReport();
        } catch (e) {
            logEvent(`error in loop: ${e.message}`);
            console.error("Error in loop:", e);
            running = false;
        }
        if (running) {
            logEvent("sleeping until next poll");
            console.log("Sleeping...");
            await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL));
        }
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main().catch(console.error);
}
