import { Hono } from "hono";
import { cors } from "hono/cors";
import { paymentMiddleware } from "@x402/hono";
import { HTTPFacilitatorClient, x402ResourceServer } from "@x402/core/server";
import { ExactEvmScheme } from "@x402/evm/exact/server";

const PAY_TO = "0x781e2C988A06C096694054479e87A05D386212C4";

const facilitator = new HTTPFacilitatorClient({
  url: "https://facilitator.payai.network"
});

const resourceServer = new x402ResourceServer(facilitator)
  .register("eip155:8453", new ExactEvmScheme());

const app = new Hono();

app.use("*", cors({
  origin: "*",
  allowMethods: ["GET", "OPTIONS"],
  allowHeaders: ["Content-Type", "PAYMENT-SIGNATURE"],
  exposeHeaders: ["PAYMENT-REQUIRED", "PAYMENT-RESPONSE"]
}));

app.use(
  paymentMiddleware(
    {
      "GET /api/data": {
        accepts: [{
          scheme: "exact",
          price: "$0.001",
          network: "eip155:8453",
          payTo: PAY_TO
        }],
        description: "RAYYA Crypto Market Data API",
        mimeType: "application/json"
      }
    },
    resourceServer
  )
);

app.get("/api/data", async (c) => {
  try {
    const result = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd"
    );

    if (!result.ok) {
      return c.json({
        success: false,
        error: "Market data unavailable"
      }, 502);
    }

    const market = await result.json();

    return c.json({
      success: true,
      service: "RAYYA Crypto Market Data API",
      network: "Base",
      price: "$0.001 USDC",
      data: {
        BTC: market.bitcoin?.usd ?? null,
        ETH: market.ethereum?.usd ?? null
      },
      currency: "USD",
      updated_at: new Date().toISOString()
    });
  } catch (error) {
    console.error("RAYYA API error:", error);

    return c.json({
      success: false,
      error: "Unable to retrieve market data"
    }, 502);
  }
});

export const config = {
  path: "/api/data"
};

export default async (request) => app.fetch(request);
