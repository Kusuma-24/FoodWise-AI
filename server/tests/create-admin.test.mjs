import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";
import { readHidden, validateAdminDetails } from "../scripts/admin-input.mjs";

class MockTerminalInput extends EventEmitter {
    isTTY = true;
    rawMode = false;

    setRawMode(enabled) {
        this.rawMode = enabled;
    }

    setEncoding() {}
    resume() {}
}

function createOutput() {
    let text = "";
    return {
        write(chunk) {
            text += chunk;
        },
        get text() {
            return text;
        }
    };
}

test("admin details are normalized and password confirmation is required", () => {
    assert.deepEqual(
        validateAdminDetails({
            name: "  Admin User ",
            email: " ADMIN@EXAMPLE.COM ",
            password: "a-long-password",
            confirmation: "a-long-password"
        }),
        {
            name: "Admin User",
            email: "admin@example.com",
            password: "a-long-password"
        }
    );
    assert.throws(
        () => validateAdminDetails({
            name: "Admin",
            email: "admin@example.com",
            password: "short",
            confirmation: "short"
        }),
        /at least 12 characters/
    );
    assert.throws(
        () => validateAdminDetails({
            name: "Admin",
            email: "admin@example.com",
            password: "a-long-password",
            confirmation: "a-different-password"
        }),
        /do not match/
    );
});

test("hidden password input does not echo characters and restores terminal mode", async () => {
    const input = new MockTerminalInput();
    const output = createOutput();
    const passwordPromise = readHidden("Password: ", input, output);

    input.emit("data", "secret-value");
    input.emit("data", "\r");

    assert.equal(await passwordPromise, "secret-value");
    assert.equal(output.text, "Password: \n");
    assert.equal(input.rawMode, false);
    assert.equal(output.text.includes("secret-value"), false);
});

test("hidden password input supports backspace and rejects non-interactive input", async () => {
    const input = new MockTerminalInput();
    const output = createOutput();
    const passwordPromise = readHidden("Password: ", input, output);

    input.emit("data", "incorrect");
    input.emit("data", "\u007f");
    input.emit("data", "\r");

    assert.equal(await passwordPromise, "incorrec");
    await assert.rejects(
        readHidden("Password: ", { isTTY: false }, output),
        /interactive terminal/
    );
});
