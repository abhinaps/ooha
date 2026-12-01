type ShopifyTokenResponse = {
  accessToken: string;
  expiresIn: number;
};

type CustomerCreateResponse = {
  errors: string[];
  userErrors: string[];
  created: boolean;
};

export type SubscribeCustomerResult =
  | { status: "created" }
  | { status: "already_exists" }
  | { status: "error"; message: string; userErrors: string[] };

const TOKEN_URL_PATH = "/admin/oauth/access_token";
const API_VERSION = "2026-10";
const DEFAULT_TOKEN_TTL_SECONDS = 86400;
const TOKEN_REFRESH_BUFFER_MS = 60_000;

let cachedToken: { value: string; expiresAt: number } | undefined;
let tokenRequest: Promise<ShopifyTokenResponse> | undefined;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getStoreDomain(): string {
  const domain = process.env.SHOPIFY_STORE_DOMAIN?.trim() || process.env.SHOPIFY_SHOP_DOMAIN?.trim();
  if (!domain) {
    throw new Error("Missing Shopify store domain.");
  }
  return domain;
}

function getRequiredEnvironmentVariable(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing ${name}.`);
  }
  return value;
}

async function requestAccessToken(): Promise<ShopifyTokenResponse> {
  const storeDomain = getStoreDomain();
  const clientId = getRequiredEnvironmentVariable("SHOPIFY_CLIENT_ID");
  const clientSecret = getRequiredEnvironmentVariable("SHOPIFY_CLIENT_SECRET");

  const response = await fetch(`https://${storeDomain}${TOKEN_URL_PATH}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "client_credentials",
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Shopify token request failed with HTTP ${response.status}.`);
  }

  const payload: unknown = await response.json();
  if (!isRecord(payload) || typeof payload.access_token !== "string" || !payload.access_token) {
    throw new Error("Shopify token response did not contain an access token.");
  }

  const expiresIn =
    typeof payload.expires_in === "number" && Number.isFinite(payload.expires_in) && payload.expires_in > 0
      ? payload.expires_in
      : DEFAULT_TOKEN_TTL_SECONDS;

  return { accessToken: payload.access_token, expiresIn };
}

async function getAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt - Date.now() >= TOKEN_REFRESH_BUFFER_MS) {
    return cachedToken.value;
  }

  if (!tokenRequest) {
    tokenRequest = requestAccessToken();
  }

  const currentRequest = tokenRequest;
  try {
    const token = await currentRequest;
    cachedToken = {
      value: token.accessToken,
      expiresAt: Date.now() + token.expiresIn * 1000,
    };
    return token.accessToken;
  } finally {
    if (tokenRequest === currentRequest) {
      tokenRequest = undefined;
    }
  }
}

function clearCachedToken(token: string): void {
  if (cachedToken?.value === token) {
    cachedToken = undefined;
  }
}

function parseMessages(value: unknown, label: string): string[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new Error(`Invalid Shopify ${label} response.`);
  }

  return value.map((entry) => {
    if (!isRecord(entry) || typeof entry.message !== "string") {
      throw new Error(`Invalid Shopify ${label} response.`);
    }
    return entry.message;
  });
}

function parseCustomerCreateResponse(payload: unknown): CustomerCreateResponse {
  if (!isRecord(payload)) {
    throw new Error("Invalid Shopify customer response.");
  }

  const errors = parseMessages(payload.errors, "GraphQL errors");
  const data = isRecord(payload.data) ? payload.data : undefined;
  const customerCreate =
    data && isRecord(data.customerCreate) ? data.customerCreate : undefined;
  const userErrors = customerCreate
    ? parseMessages(customerCreate.userErrors, "customer errors")
    : [];
  const customer =
    customerCreate && isRecord(customerCreate.customer) ? customerCreate.customer : undefined;

  return {
    errors,
    userErrors,
    created: typeof customer?.id === "string" && customer.id.length > 0,
  };
}

async function createCustomer(email: string, token: string): Promise<Response> {
  const storeDomain = getStoreDomain();
  const query = `mutation CreateCustomer($input: CustomerInput!) {
    customerCreate(input: $input) {
      customer { id }
      userErrors { field message }
    }
  }`;

  return fetch(`https://${storeDomain}/admin/api/${API_VERSION}/graphql.json`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Access-Token": token,
    },
    body: JSON.stringify({
      query,
      variables: {
        input: {
          email,
          tags: ["OOHA Prelaunch"],
          emailMarketingConsent: {
            marketingState: "SUBSCRIBED",
            marketingOptInLevel: "SINGLE_OPT_IN",
          },
        },
      },
    }),
    cache: "no-store",
  });
}

export async function subscribeCustomer(email: string): Promise<SubscribeCustomerResult> {
  try {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const token = await getAccessToken();
      const response = await createCustomer(email, token);

      if (response.status === 401 && attempt === 0) {
        clearCachedToken(token);
        continue;
      }

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        return {
          status: "error",
          message: `Shopify returned an invalid response with HTTP ${response.status}.`,
          userErrors: [],
        };
      }

      let result: CustomerCreateResponse;
      try {
        result = parseCustomerCreateResponse(payload);
      } catch (error) {
        const detail = error instanceof Error ? error.message : "Invalid Shopify customer response.";
        return {
          status: "error",
          message: response.ok
            ? detail
            : `Shopify customer request failed with HTTP ${response.status}: ${detail}`,
          userErrors: [],
        };
      }

      if (result.userErrors.some((message) => /taken|already/i.test(message))) {
        return { status: "already_exists" };
      }
      if (!response.ok) {
        return {
          status: "error",
          message: [
            `Shopify customer request failed with HTTP ${response.status}.`,
            ...result.errors,
          ].join(" "),
          userErrors: result.userErrors,
        };
      }
      if (result.errors.length > 0) {
        return {
          status: "error",
          message: `Shopify GraphQL error: ${result.errors.join("; ")}`,
          userErrors: result.userErrors,
        };
      }
      if (result.userErrors.length > 0) {
        return {
          status: "error",
          message: "Shopify rejected the customer request.",
          userErrors: result.userErrors,
        };
      }
      if (!result.created) {
        return {
          status: "error",
          message: "Shopify customer response did not contain a created customer.",
          userErrors: [],
        };
      }

      return { status: "created" };
    }

    return {
      status: "error",
      message: "Shopify customer request remained unauthorized after retrying.",
      userErrors: [],
    };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : "Unexpected Shopify request error.",
      userErrors: [],
    };
  }
}

/* ------------------------------------------------------------------ */
/* Game-win signups                                                    */
/* ------------------------------------------------------------------ */

/**
 * Tags added when someone wins the game and leaves an email. A Shopify Flow
 * that starts on "Customer tags added" checks which tag was added and sends
 * the matching email. Tag names must match the Flow conditions exactly.
 */
export const GAME_WIN_NEW_TAG = "ooha-game-win-new";
export const GAME_WIN_EXISTING_TAG = "ooha-game-win-existing";
const PRELAUNCH_TAG = "OOHA Prelaunch";

export type GameWinResult =
  | { status: "new_customer" }
  | { status: "existing_customer" }
  | { status: "already_claimed" }
  | { status: "error"; message: string };

type GraphqlPayload = { data?: Record<string, unknown>; errors: string[] };

async function adminGraphql(query: string, variables: Record<string, unknown>): Promise<GraphqlPayload> {
  const storeDomain = getStoreDomain();
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const token = await getAccessToken();
    const response = await fetch(`https://${storeDomain}/admin/api/${API_VERSION}/graphql.json`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": token },
      body: JSON.stringify({ query, variables }),
      cache: "no-store",
    });

    if (response.status === 401 && attempt === 0) {
      clearCachedToken(token);
      continue;
    }

    const payload: unknown = await response.json().catch(() => undefined);
    if (!isRecord(payload)) {
      throw new Error(`Shopify returned an invalid response with HTTP ${response.status}.`);
    }
    const errors = parseMessages(payload.errors, "GraphQL errors");
    if (!response.ok) {
      throw new Error([`Shopify request failed with HTTP ${response.status}.`, ...errors].join(" "));
    }
    return { data: isRecord(payload.data) ? payload.data : undefined, errors };
  }
  throw new Error("Shopify request remained unauthorized after retrying.");
}

function readUserErrors(data: Record<string, unknown> | undefined, field: string): string[] {
  const node = data && isRecord(data[field]) ? data[field] : undefined;
  return node ? parseMessages(node.userErrors, `${field} errors`) : [];
}

type ExistingCustomer = { id: string; tags: string[]; subscribed: boolean };

async function findCustomerByEmail(email: string): Promise<ExistingCustomer | undefined> {
  const { data, errors } = await adminGraphql(
    `query FindCustomer($query: String!) {
      customers(first: 1, query: $query) {
        nodes { id tags emailMarketingConsent { marketingState } }
      }
    }`,
    { query: `email:"${email.replace(/["\\]/g, "")}"` },
  );
  if (errors.length > 0) {
    throw new Error(`Shopify customer lookup failed: ${errors.join("; ")}`);
  }
  const customers = data && isRecord(data.customers) ? data.customers : undefined;
  const nodes = customers && Array.isArray(customers.nodes) ? customers.nodes : [];
  const node: unknown = nodes[0];
  if (!isRecord(node) || typeof node.id !== "string") {
    return undefined;
  }
  const consent = isRecord(node.emailMarketingConsent) ? node.emailMarketingConsent : undefined;
  return {
    id: node.id,
    tags: Array.isArray(node.tags) ? node.tags.filter((tag): tag is string => typeof tag === "string") : [],
    subscribed: consent?.marketingState === "SUBSCRIBED",
  };
}

async function createSubscribedCustomer(email: string): Promise<string | undefined> {
  const { data, errors } = await adminGraphql(
    `mutation CreateCustomer($input: CustomerInput!) {
      customerCreate(input: $input) {
        customer { id }
        userErrors { field message }
      }
    }`,
    {
      input: {
        email,
        tags: [PRELAUNCH_TAG],
        emailMarketingConsent: { marketingState: "SUBSCRIBED", marketingOptInLevel: "SINGLE_OPT_IN" },
      },
    },
  );
  if (errors.length > 0) {
    throw new Error(`Shopify GraphQL error: ${errors.join("; ")}`);
  }
  const userErrors = readUserErrors(data, "customerCreate");
  if (userErrors.some((message) => /taken|already/i.test(message))) {
    return undefined;
  }
  if (userErrors.length > 0) {
    throw new Error(`Shopify rejected the customer: ${userErrors.join("; ")}`);
  }
  const customerCreate = data && isRecord(data.customerCreate) ? data.customerCreate : undefined;
  const customer = customerCreate && isRecord(customerCreate.customer) ? customerCreate.customer : undefined;
  if (typeof customer?.id !== "string") {
    throw new Error("Shopify customer response did not contain a created customer.");
  }
  return customer.id;
}

async function subscribeExistingCustomer(customerId: string): Promise<void> {
  const { data, errors } = await adminGraphql(
    `mutation Subscribe($input: CustomerEmailMarketingConsentUpdateInput!) {
      customerEmailMarketingConsentUpdate(input: $input) {
        userErrors { field message }
      }
    }`,
    {
      input: {
        customerId,
        emailMarketingConsent: { marketingState: "SUBSCRIBED", marketingOptInLevel: "SINGLE_OPT_IN" },
      },
    },
  );
  const problems = [...errors, ...readUserErrors(data, "customerEmailMarketingConsentUpdate")];
  if (problems.length > 0) {
    // Not fatal: the tag still goes on, and Flow can still notify the team.
    console.error("Could not update marketing consent for existing customer:", problems);
  }
}

async function addTags(customerId: string, tags: string[]): Promise<void> {
  const { data, errors } = await adminGraphql(
    `mutation AddTags($id: ID!, $tags: [String!]!) {
      tagsAdd(id: $id, tags: $tags) {
        userErrors { field message }
      }
    }`,
    { id: customerId, tags },
  );
  const problems = [...errors, ...readUserErrors(data, "tagsAdd")];
  if (problems.length > 0) {
    throw new Error(`Shopify could not tag the customer: ${problems.join("; ")}`);
  }
}

/**
 * Records a game win. New emails become subscribed customers tagged
 * GAME_WIN_NEW_TAG; emails already in Shopify get GAME_WIN_EXISTING_TAG.
 * The tag is added in a separate call so the "Customer tags added" Flow
 * trigger fires in both cases. Someone who already holds either tag is left
 * alone, so replaying the game never sends a second email.
 */
export async function recordGameWin(email: string): Promise<GameWinResult> {
  try {
    const createdId = await createSubscribedCustomer(email);
    if (createdId) {
      await addTags(createdId, [GAME_WIN_NEW_TAG]);
      return { status: "new_customer" };
    }

    const existing = await findCustomerByEmail(email);
    if (!existing) {
      return { status: "error", message: "Customer exists but could not be found by email." };
    }
    if (existing.tags.includes(GAME_WIN_NEW_TAG) || existing.tags.includes(GAME_WIN_EXISTING_TAG)) {
      return { status: "already_claimed" };
    }
    if (!existing.subscribed) {
      await subscribeExistingCustomer(existing.id);
    }
    await addTags(existing.id, [GAME_WIN_EXISTING_TAG]);
    return { status: "existing_customer" };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : "Unexpected Shopify request error.",
    };
  }
}
