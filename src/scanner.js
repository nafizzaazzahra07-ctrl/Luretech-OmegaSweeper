import { agent } from "@future-agi/omega-sdk";
import fs from "fs";
import { fetchOpenIssues } from "./sonar-client.js";
import { logEvent } from "./index.js";

export const scannerAgent = agent({
    name: "Scanner",
});

export async function scan() {
    console.log("Scanner running...");
    const statePath = "runs/state.json";
    const state = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, "utf-8")) : { pending: [], completed: [] };
    
    const completedSet = new Set(state.completed);
    const pendingSet = new Set(state.pending.map(p => p.key));
    
    const issues = await fetchOpenIssues();
    const newIssues = issues.filter(i => !completedSet.has(i.key) && !pendingSet.has(i.key));
    
    if (newIssues.length > 0) {
        state.pending.push(...newIssues);
        const tempPath = `${statePath}.tmp`;
        fs.writeFileSync(tempPath, JSON.stringify(state, null, 2));
        fs.renameSync(tempPath, statePath);
        
        for (const issue of newIssues) {
            logEvent({ event: "enqueued_issue", issueKey: issue.key, filePath: issue.component });
        }
        console.log(`Enqueued ${newIssues.length} issues.`);
        return true;
    }
    return false;
}
