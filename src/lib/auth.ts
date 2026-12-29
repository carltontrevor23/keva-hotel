import "server-only";

import { APIError, betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "@/lib/prisma";

function readAuthConfiguration() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (
    !secret ||
    secret.trim() !== secret ||
    secret.length < 32 ||
    secret === "REPLACE_WITH_CRYPTOGRAPHICALLY_RANDOM_SECRET"
  ) {
    throw new Error(
      "BETTER_AUTH_SECRET must be a configured, random value of at least 32 characters."
    );
  }

  const baseURL = process.env.BETTER_AUTH_URL;
  if (!baseURL) {
    throw new Error("BETTER_AUTH_URL is required.");
  }

  let parsedURL: URL;
  try {
    parsedURL = new URL(baseURL);
  } catch {
    throw new Error(
      "BETTER_AUTH_URL must be a valid absolute HTTP or HTTPS URL."
    );
  }

  if (
    !["http:", "https:"].includes(parsedURL.protocol) ||
    parsedURL.username ||
    parsedURL.password ||
    parsedURL.search ||
    parsedURL.hash
  ) {
    throw new Error(
      "BETTER_AUTH_URL must be an HTTP or HTTPS URL without credentials, query, or fragment."
    );
  }
  if (process.env.NODE_ENV === "production" && parsedURL.protocol !== "https:") {
    throw new Error("BETTER_AUTH_URL must use HTTPS in production.");
  }

  const ipAddressHeader = process.env.BETTER_AUTH_IP_ADDRESS_HEADER
    ?.trim()
    .toLowerCase();
  if (ipAddressHeader && !/^[a-z0-9-]+$/.test(ipAddressHeader)) {
    throw new Error(
      "BETTER_AUTH_IP_ADDRESS_HEADER must be a valid HTTP header name."
    );
  }

  const trustedProxies =
    process.env.BETTER_AUTH_TRUSTED_PROXIES?.split(",")
      .map((proxy) => proxy.trim())
      .filter(Boolean) ?? [];

  if (trustedProxies.length > 0 && !ipAddressHeader) {
    throw new Error(
      "BETTER_AUTH_TRUSTED_PROXIES requires BETTER_AUTH_IP_ADDRESS_HEADER."
    );
  }
  if (
    process.env.NODE_ENV === "production" &&
    ipAddressHeader === "x-forwarded-for" &&
    trustedProxies.length === 0
  ) {
    throw new Error(
      "Configure exact BETTER_AUTH_TRUSTED_PROXIES before trusting x-forwarded-for in production."
    );
  }

  return {
    secret,
    baseURL,
    ipAddressHeaders: ipAddressHeader ? [ipAddressHeader] : [],
    trustedProxies,
  };
}

const authConfiguration = readAuthConfiguration();

export const auth = betterAuth({
  appName: "Keva Hotel",
  baseURL: authConfiguration.baseURL,
  secret: authConfiguration.secret,
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 12,
    maxPasswordLength: 128,
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "STAFF",
        input: false,
      },
      isActive: {
        type: "boolean",
        required: false,
        defaultValue: true,
        input: false,
        returned: false,
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 8,
    disableSessionRefresh: true,
    cookieCache: { enabled: false },
  },
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
    },
  },
  advanced: {
    ipAddress: {
      ipAddressHeaders: authConfiguration.ipAddressHeaders,
      ...(authConfiguration.trustedProxies.length > 0
        ? { trustedProxies: authConfiguration.trustedProxies }
        : {}),
    },
    useSecureCookies: process.env.NODE_ENV === "production",
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    },
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const user = await prisma.user.findUnique({
            where: { id: session.userId },
            select: { isActive: true },
          });

          if (!user?.isActive) {
            throw new APIError("UNAUTHORIZED", {
              message: "Invalid email or password",
            });
          }
        },
      },
    },
  },
});
