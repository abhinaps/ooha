import { NextRequest, NextResponse } from "next/server";
import { subscribeCustomer } from "@/lib/shopify";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  let body: { email?: string };
  try {
    body = (await request.json()) as { email?: string };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const email = String(body.email ?? "").trim();

  if (!email || !emailPattern.test(email)) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }

  const storeDomain = process.env.SHOPIFY_STORE_DOMAIN?.trim() || process.env.SHOPIFY_SHOP_DOMAIN?.trim();
  const missingConfiguration = [
    !storeDomain && "SHOPIFY_STORE_DOMAIN",
    !process.env.SHOPIFY_CLIENT_ID?.trim() && "SHOPIFY_CLIENT_ID",
    !process.env.SHOPIFY_CLIENT_SECRET?.trim() && "SHOPIFY_CLIENT_SECRET",
  ].filter((name): name is string => Boolean(name));

  if (missingConfiguration.length > 0) {
    console.error("Email subscription is unavailable: Shopify environment variables are missing.", {
      missing: missingConfiguration,
    });
    return NextResponse.json(
      { error: "Email signups are temporarily unavailable. Please try again later." },
      { status: 503 },
    );
  }

  const result = await subscribeCustomer(email);
  if (result.status === "already_exists") {
    return NextResponse.json({ message: "Email already subscribed." }, { status: 200 });
  }
  if (result.status === "error") {
    console.error("Shopify customer subscription failed:", result.message, ...result.userErrors);
    return NextResponse.json(
      { error: "Unable to submit your email right now. Please try again later." },
      { status: 502 },
    );
  }

  return NextResponse.json({ message: "Thanks! You are on the OOHA prelaunch list." }, { status: 200 });
}
