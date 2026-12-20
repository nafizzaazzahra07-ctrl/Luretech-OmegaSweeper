import fs from "fs";

export async function fetchOpenIssues() {
    const token = process.env.SONAR_TOKEN;
    if (!token) throw new Error("SONAR_TOKEN not set");

    const response = await fetch(
        `https://sonarcloud.io/api/issues/search?componentKeys=nafizzaazzahra07-ctrl_Luretech-OmegaSweeper&statuses=OPEN&types=CODE_SMELL,BUG,VULNERABILITY`,
        {
            headers: {
                Authorization: `Basic ${Buffer.from(token + ":").toString("base64")}`,
            },
        }
    );

    if (!response.ok) {
        throw new Error(`SonarQube API error: ${response.statusText}`);
    }

    const data = await response.json();
    return data.issues.map(issue => ({
        key: issue.key,
        component: issue.component,
        line: issue.line,
        rule: issue.rule,
        message: issue.message,
        type: issue.type
    }));
}
