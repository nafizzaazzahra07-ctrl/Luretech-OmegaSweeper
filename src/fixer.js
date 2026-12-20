import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { logEvent } from "./index.js";

export async function fixNext() {
    console.log("Fixer running...");
    const statePath = "runs/state.json";
    if (!fs.existsSync(statePath)) return;
    
    let state = JSON.parse(fs.readFileSync(statePath, "utf-8"));
    if (state.pending.length === 0) return;
    
    const issue = state.pending.shift();
    // Resolve path: last segment of component, reject ..
    const parts = issue.component.split(":");
    const rawPath = parts[parts.length - 1].trim();
    const filePath = path.normalize(rawPath).replace(/^(\.\.(\/|\\|$))+/, "");
    
    console.log(`Fixing issue ${issue.key} in ${filePath}:${issue.line}`);
    
    try {
        if (!fs.existsSync(filePath)) {
            logEvent({ event: "skipped_missing_path", issueKey: issue.key, filePath, status: "skipped" });
            console.log(`File ${filePath} not found, skipping.`);
        } else {
            logEvent({ event: "started_fixing", issueKey: issue.key, filePath, status: "in_progress" });
            
            // Execute tirion --prompt safely using execFileSync argument array
            execFileSync("tirion", ["--prompt", issue.message], { stdio: "inherit" });
            
            // Verify only if JS file
            if (filePath.match(/\.(js|mjs|cjs)$/)) {
                execFileSync("node", ["--check", filePath], { stdio: "inherit" });
            }
            
            logEvent({ event: "finished_fixing", issueKey: issue.key, filePath, status: "completed" });
        }
        
        state.completed = [...new Set([...state.completed, issue.key])];
        const tempPath = `${statePath}.tmp`;
        fs.writeFileSync(tempPath, JSON.stringify(state, null, 2));
        fs.renameSync(tempPath, statePath);
        
        console.log(`Issue ${issue.key} fixed.`);
    } catch (e) {
        logEvent({ event: "failed_fixing", issueKey: issue.key, filePath, status: "failed" });
        console.error(`Failed to fix ${issue.key}: ${e.message}`);
    }
}
