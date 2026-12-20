import { OmegaAgent } from "@future-agi/omega-core";
import fs from "fs";

export const scannerAgent = new OmegaAgent({
    name: "Scanner",
});

async function scan() {
    // 1. Fetch from SonarQube API
    // 2. Filter CODE_SMELL/BUG
    // 3. Deduplicate vs runs/state.json
    // 4. Update runs/state.json
}
