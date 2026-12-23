import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { logEvent } from "./index.js";

export async function fixNext({ runCommand = execFileSync } = {}) {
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
            state.pending.push(issue); // Put back
        } else {
            logEvent({ event: "started_fixing", issueKey: issue.key, filePath, status: "in_progress" });
            
            const beforeHash = fs.readFileSync(filePath, "hex");
            
            // Execute tirion --prompt
            // STRICT instructions to only edit filePath, avoid package.json/npm, avoid stray files.
            const prompt = `${issue.message}
            
            STRICT RULES:
            1. ONLY edit the file ${filePath}.
            2. NEVER touch package.json, run npm install, or run npm update unless the target file is package.json.
            3. Do NOT create any stray files (e.g. task_plan.md).
            4. Make sure the "PATH" variable only contains fixed, unwriteable directories.
            `;
            
            const env = { ...process.env, PATH: "/usr/local/bin:/usr/bin:/bin" };
            runCommand("tirion", ["--prompt", prompt], { stdio: "inherit", env });
            
            const afterHash = fs.readFileSync(filePath, "hex");
            
            if (beforeHash === afterHash) {
                 throw new Error("Target file was not modified.");
            }
            
            // Verify only if JS file
            if (filePath.match(/\.(js|mjs|cjs)$/)) {
                runCommand("node", ["--check", filePath], { stdio: "inherit", env });
            }
            
            logEvent({ event: "finished_fixing", issueKey: issue.key, filePath, status: "completed" });
            state.completed = [...new Set([...state.completed, issue.key])];
        }
        
        const tempPath = `${statePath}.tmp`;
        fs.writeFileSync(tempPath, JSON.stringify(state, null, 2));
        fs.renameSync(tempPath, statePath);
        
        console.log(`Issue ${issue.key} processed.`);
    } catch (e) {
        logEvent({ event: "failed_fixing", issueKey: issue.key, filePath, status: "failed" });
        console.error(`Failed to fix ${issue.key}: ${e.message}`);
    }
}
