import { exec } from "child_process";

// Security: Command injection vulnerability
export function processFolder(folderName) {
    exec("ls " + folderName, (error, stdout, stderr) => {
        if (error) {
            console.error(`exec error: ${error}`);
            return;
        }
        console.log(`stdout: ${stdout}`);
    });
}
