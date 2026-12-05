import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

export function readHidden(prompt, input = stdin, output = stdout) {
    if (!input.isTTY || typeof input.setRawMode !== "function") {
        return Promise.reject(
            new Error("Password entry requires an interactive terminal.")
        );
    }

    return new Promise((resolve, reject) => {
        const characters = [];
        let settled = false;

        const cleanup = () => {
            input.removeListener("data", onData);
            input.removeListener("end", onEnd);
            input.removeListener("error", onError);
            input.setRawMode(false);
            output.write("\n");
        };

        const finish = (error) => {
            if (settled) return;
            settled = true;
            cleanup();
            if (error) reject(error);
            else resolve(characters.join(""));
        };

        const onData = chunk => {
            for (const character of chunk.toString()) {
                if (character === "\r" || character === "\n") {
                    finish();
                    return;
                }
                if (character === "\u0003" || character === "\u0004") {
                    finish(new Error("Password entry cancelled."));
                    return;
                }
                if (character === "\u007f" || character === "\b") {
                    characters.pop();
                    continue;
                }
                if (character === "\u0015") {
                    characters.length = 0;
                    continue;
                }
                characters.push(character);
            }
        };
        const onEnd = () => finish(new Error("Input ended during password entry."));
        const onError = error => finish(error);

        input.on("data", onData);
        input.once("end", onEnd);
        input.once("error", onError);
        try {
            input.setRawMode(true);
            input.setEncoding("utf8");
            input.resume();
            output.write(prompt);
        } catch (error) {
            finish(error);
        }
    });
}

export function validateAdminDetails({ name, email, password, confirmation }) {
    const normalizedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedName || !normalizedEmail) {
        throw new Error("Administrator name and email are required.");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        throw new Error("Administrator email must be a valid email address.");
    }
    if (password.length < 12) {
        throw new Error("Password must contain at least 12 characters.");
    }
    if (password !== confirmation) {
        throw new Error("Passwords do not match.");
    }

    return { name: normalizedName, email: normalizedEmail, password };
}

export async function promptAdminDetails(input = stdin, output = stdout) {
    const readline = createInterface({ input, output });
    let name;
    let email;
    try {
        name = await readline.question("Administrator name: ");
        email = await readline.question("Administrator email: ");
    } finally {
        readline.close();
    }

    const password = await readHidden(
        "Administrator password (12+ characters): ",
        input,
        output
    );
    const confirmation = await readHidden("Confirm administrator password: ", input, output);

    return validateAdminDetails({ name, email, password, confirmation });
}
