import { NextRequest, NextResponse } from "next/server";
import { recordGameWin, subscribeCustomer } from "@/lib/shopify";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  let body: { email?: string; source?: string };
  try {
    body = (await request.json()) as { email?: string; source?: string };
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

  if (body.source === "game-win") {
    const win = await recordGameWin(email);
    if (win.status === "error") {
      console.error("Shopify game-win signup failed:", win.message);
      return NextResponse.json(
        { error: "Unable to submit your email right now. Please try again later." },
        { status: 502 },
      );
    }
    const messages = {
      new_customer: "You're in! Check your inbox for your reward.",
      existing_customer: "Good to see you again! Check your inbox.",
      already_claimed: "You've already claimed your reward. Check your inbox.",
    } as const;
    return NextResponse.json({ message: messages[win.status] }, { status: 200 });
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
