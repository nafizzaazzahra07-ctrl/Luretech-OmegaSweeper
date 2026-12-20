import { OmegaAgent } from "@future-agi/omega-core";
import { execSync } from "child_process";
import fs from "fs";

export const fixerAgent = new OmegaAgent({
    name: "Fixer",
});

async function fixNext() {
    // 1. Claim issue from runs/state.json
    // 2. Invoke `tirion --prompt`
    // 3. Verify with `npm test`
    // 4. Update status in runs/state.json
}
