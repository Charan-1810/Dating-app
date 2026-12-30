// Razorpay helpers. Server only: they use the key secret.
import { createHmac, timingSafeEqual } from "node:crypto";

const API = "https://api.razorpay.com/v1";

function sign(text, secret) {
  return createHmac("sha256", secret).update(text).digest("hex");
}

// Compare in constant time, so response times don't reveal how much of a guess was right
function matches(expected, received) {
  const a = Buffer.from(expected);
  const b = Buffer.from(String(received ?? ""));
  return a.length === b.length && timingSafeEqual(a, b);
}

// Checkout signs "order_id|payment_id" with the key secret
export function isValidPaymentSignature({ orderId, paymentId, signature }, secret) {
  return Boolean(secret) && matches(sign(`${orderId}|${paymentId}`, secret), signature);
}

// Webhooks sign the raw request body with the webhook secret
export function isValidWebhookSignature(rawBody, signature, secret) {
  return Boolean(secret) && matches(sign(rawBody, secret), signature);
}

async function call(path, options) {
  const { RAZORPAY_KEY_ID: id, RAZORPAY_KEY_SECRET: secret } = process.env;
  if (!id || !secret) throw new Error("RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are not set");
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Razorpay ${path.split("/")[1]} request failed with status ${res.status}`);
  return res.json();
}

export const createOrder = (amountPaise) =>
  call("/orders", { method: "POST", body: JSON.stringify({ amount: amountPaise, currency: "INR" }) });

export const fetchPayment = (paymentId) => call(`/payments/${encodeURIComponent(paymentId)}`);
