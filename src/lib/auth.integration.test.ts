import "dotenv/config";

import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "better-auth/crypto";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const hasIsolatedTestDatabase =
  Boolean(testDatabaseUrl) && testDatabaseUrl !== process.env.DATABASE_URL;
const integration = hasIsolatedTestDatabase ? describe : describe.skip;
const baseURL = "http://localhost:3000";
const password = "Auth-Integration-Test-Password-42!";
const createdUserIds: string[] = [];
let prisma: typeof import("@/lib/prisma").prisma;
let auth: typeof import("@/lib/auth").auth;

async function createUser(
  role: "ADMIN" | "STAFF",
  isActive = true
): Promise<{ id: string; email: string }> {
  const id = randomUUID();
  const email = `auth-test-${id}@example.com`;
  const passwordHash = await hashPassword(password);

  await prisma.user.create({
    data: {
      id,
      name: "Authentication Test",
      email,
      emailVerified: true,
      role,
      isActive,
      accounts: {
        create: {
          id: randomUUID(),
          accountId: id,
          providerId: "credential",
          password: passwordHash,
        },
      },
    },
  });

  createdUserIds.push(id);
  return { id, email };
}

async function authRequest(
  path: string,
  options: { method?: string; body?: unknown; cookie?: string } = {}
) {
  const headers = new Headers({
    origin: baseURL,
    "x-forwarded-for": `10.${randomBytes(3).join(".")}`,
  });

  if (options.body !== undefined) {
    headers.set("content-type", "application/json");
  }
  if (options.cookie) {
    headers.set("cookie", options.cookie);
  }

  return auth.handler(
    new Request(`${baseURL}/api/auth/${path}`, {
      method: options.method ?? "GET",
      headers,
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    })
  );
}

function getCookieHeader(response: Response) {
  const cookies = response.headers.getSetCookie();
  return cookies.map((cookie) => cookie.split(";")[0]).join("; ");
}

integration("Better Auth HTTP integration", () => {
  beforeAll(async () => {
    process.env.DATABASE_URL = testDatabaseUrl;
    process.env.BETTER_AUTH_URL = baseURL;
    process.env.BETTER_AUTH_SECRET ??= randomBytes(32).toString("base64url");

    ({ prisma } = await import("@/lib/prisma"));
    ({ auth } = await import("@/lib/auth"));
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    await prisma.$disconnect();
  });

  it("creates a server-side session after a valid ADMIN login", async () => {
    const user = await createUser("ADMIN");
    const response = await authRequest("sign-in/email", {
      method: "POST",
      body: { email: user.email, password },
    });

    expect(response.ok).toBe(true);
    expect(getCookieHeader(response)).toContain("session_token=");
    await expect(
      prisma.session.findFirst({ where: { userId: user.id } })
    ).resolves.not.toBeNull();
  });

  it("rejects incorrect credentials without creating a session", async () => {
    const user = await createUser("STAFF");
    const response = await authRequest("sign-in/email", {
      method: "POST",
      body: { email: user.email, password: "Not-the-correct-password-42!" },
    });

    expect(response.ok).toBe(false);
    await expect(
      prisma.session.findFirst({ where: { userId: user.id } })
    ).resolves.toBeNull();
  });

  it("invalidates a session on logout", async () => {
    const user = await createUser("STAFF");
    const login = await authRequest("sign-in/email", {
      method: "POST",
      body: { email: user.email, password },
    });
    const cookie = getCookieHeader(login);
    expect(cookie).toContain("session_token=");

    const logout = await authRequest("sign-out", {
      method: "POST",
      body: {},
      cookie,
    });

    expect(logout.ok).toBe(true);
    await expect(
      prisma.session.findFirst({ where: { userId: user.id } })
    ).resolves.toBeNull();
    const session = await authRequest("get-session", { cookie });
    await expect(session.json()).resolves.toBeNull();
  });

  it("rejects login for an inactive account", async () => {
    const user = await createUser("STAFF", false);
    const response = await authRequest("sign-in/email", {
      method: "POST",
      body: { email: user.email, password },
    });

    expect(response.ok).toBe(false);
    await expect(
      prisma.session.findFirst({ where: { userId: user.id } })
    ).resolves.toBeNull();
  });
});
