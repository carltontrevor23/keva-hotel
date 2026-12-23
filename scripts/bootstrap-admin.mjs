import "dotenv/config";

import { randomUUID } from "node:crypto";
import { emitKeypressEvents } from "node:readline";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { hashPassword } from "better-auth/crypto";
import { Pool } from "pg";
import { z } from "zod";

const inputSchema = z.object({
  email: z.email().max(254),
  name: z.string().trim().min(1).max(120),
  password: z.string().min(12).max(128),
});

function readHidden(prompt) {
  if (!stdin.isTTY || typeof stdin.setRawMode !== "function") {
    throw new Error("Run this command from an interactive terminal.");
  }

  emitKeypressEvents(stdin);
  const previousRawMode = stdin.isRaw;
  stdin.setRawMode(true);
  stdin.resume();
  stdout.write(prompt);

  return new Promise((resolve, reject) => {
    let value = "";

    function finish(error) {
      stdin.off("keypress", onKeypress);
      stdin.setRawMode(previousRawMode);
      stdout.write("\n");
      if (error) reject(error);
      else resolve(value);
    }

    function onKeypress(character, key) {
      if (key?.ctrl && key.name === "c") {
        finish(new Error("Administrator bootstrap cancelled."));
      } else if (key?.name === "return" || key?.name === "enter") {
        finish();
      } else if (key?.name === "backspace") {
        value = value.slice(0, -1);
      } else if (character && !key?.ctrl && !key?.meta) {
        value += character;
      }
    }

    stdin.on("keypress", onKeypress);
  });
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("Set DATABASE_URL before bootstrapping the administrator.");
  }

  const prompts = createInterface({ input: stdin, output: stdout });
  const emailInput = await prompts.question("Administrator email: ");
  const name = await prompts.question("Administrator name: ");
  prompts.close();

  const email = emailInput.trim().toLowerCase();
  const password = await readHidden("Administrator password (12-128 characters): ");
  const confirmation = await readHidden("Confirm administrator password: ");

  if (password !== confirmation) {
    throw new Error("The passwords do not match.");
  }

  const input = inputSchema.parse({ email, name, password });
  const passwordHash = await hashPassword(input.password);
  const userId = randomUUID();
  const accountRecordId = randomUUID();
  const pool = new Pool({ connectionString: databaseUrl });
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock($1)", [68420371]);

    const existingAdmin = await client.query(
      'SELECT "id" FROM "user" WHERE "role" = \'ADMIN\' LIMIT 1'
    );
    if (existingAdmin.rowCount) {
      throw new Error(
        "An administrator already exists. Use the established account recovery process."
      );
    }

    await client.query(
      `INSERT INTO "user"
        ("id", "name", "email", "emailVerified", "role", "isActive", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, true, 'ADMIN', true, NOW(), NOW())`,
      [userId, input.name, input.email]
    );

    await client.query(
      `INSERT INTO "account"
        ("id", "accountId", "providerId", "userId", "password", "createdAt", "updatedAt")
       VALUES ($1, $2, 'credential', $2, $3, NOW(), NOW())`,
      [accountRecordId, userId, passwordHash]
    );

    await client.query("COMMIT");
    stdout.write(`Administrator account created for ${input.email}.\n`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  stdout.write(
    `${error instanceof Error ? error.message : "Administrator bootstrap failed."}\n`
  );
  process.exitCode = 1;
});
