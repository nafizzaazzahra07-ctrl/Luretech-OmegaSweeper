import { agent } from "@future-agi/omega-sdk";
import fs from "fs";
import { fetchOpenIssues } from "./sonar-client.js";

export const scannerAgent = agent({
    name: "Scanner",
});

export async function scan() {
    // Dummy issue for testing
    console.log("Scanner running...");
    const statePath = "runs/state.json";
    const state = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, "utf-8")) : { pending: [], completed: [] };
    
    const issues = await fetchOpenIssues();
    const newIssues = issues.filter(i => !state.completed.includes(i.key) && !state.pending.find(p => p.key === i.key));
    
    if (newIssues.length > 0) {
        state.pending.push(...newIssues);
        const tempPath = `${statePath}.tmp`;
        fs.writeFileSync(tempPath, JSON.stringify(state, null, 2));
        fs.renameSync(tempPath, statePath);
        console.log(`Enqueued ${newIssues.length} issues.`);
        return true;
    }
    return false;
}
