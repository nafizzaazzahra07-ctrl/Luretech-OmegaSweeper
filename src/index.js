import fs from "fs";
import { scan } from "./scanner.js";
import { fixNext } from "./fixer.js";

const POLL_INTERVAL = parseInt(process.env.POLL_INTERVAL_MS || "600000");

async function main() {
    console.log("Tech Debt Night Crew starting...");
    if (!fs.existsSync("runs")) fs.mkdirSync("runs");
    
    while (true) {
        try {
            await scan();
            await fixNext();
        } catch (e) {
            console.error("Error in loop:", e);
        }
        console.log("Sleeping...");
        await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL));
    }
}

main().catch(console.error);
