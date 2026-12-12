// Store the private proxy token outside the checkout, including on synced desktops.
import { randomBytes, createHash } from "node:crypto";
import { homedir } from "node:os";
import { join } from "node:path";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
const dir = join(homedir(), ".config", "aj-jewellers");
mkdirSync(dir, { recursive: true, mode: 0o700 });
const file = join(dir, "worker-key");
if (!existsSync(file))
  writeFileSync(file, randomBytes(32).toString("hex"), {
    mode: 0o600,
    flag: "wx",
  });
const token = readFileSync(file, "utf8").trim();
if (!/^[a-f0-9]{64}$/.test(token)) throw Error("Invalid gateway credential.");
export const digest = createHash("sha256").update(token).digest("hex");
if (process.argv[2] === "--pipe-to-wrangler" && !process.stdout.isTTY)
  process.stdout.write(token);
