import { agent } from "@future-agi/omega-sdk";
import { execSync } from "child_process";
import fs from "fs";

export const fixerAgent = agent({
    name: "Fixer",
});

export async function fixNext() {
    console.log("Fixer running...");
    const statePath = "runs/state.json";
    if (!fs.existsSync(statePath)) return;
    
    const state = JSON.parse(fs.readFileSync(statePath, "utf-8"));
    if (state.pending.length === 0) return;
    
    const issue = state.pending.shift();
    console.log(`Fixing issue ${issue.key} in ${issue.component}:${issue.line}`);
    
    try {
        // Execute tirion --prompt
        const prompt = `Fix issue ${issue.rule} in ${issue.component} at line ${issue.line}: ${issue.message}. Only edit the target file to fix the issue. DO NOT run npm start, node src/index.js, or any long-running background server/loop. Verify only with node --check ${issue.component} and exit immediately.`;
        execSync(`tirion --prompt "${prompt}"`, { stdio: "inherit" });
        
        // Verify (dummy check)
        execSync(`node --check ${issue.component}`);
        
        state.completed.push(issue.key);
        fs.writeFileSync(statePath, JSON.stringify(state, null, 2));
        console.log(`Issue ${issue.key} fixed.`);
    } catch (e) {
        console.error(`Failed to fix ${issue.key}: ${e.message}`);
        // Log event
    }
}
