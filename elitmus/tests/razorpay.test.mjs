import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { isValidPaymentSignature, isValidWebhookSignature } from "../lib/razorpay.js";

const hmac = (text, secret) => createHmac("sha256", secret).update(text).digest("hex");

test("payment signature", () => {
  const signature = hmac("order_1|pay_1", "secret");
  const ok = { orderId: "order_1", paymentId: "pay_1", signature };
  assert.equal(isValidPaymentSignature(ok, "secret"), true);
  assert.equal(isValidPaymentSignature({ ...ok, orderId: "order_2" }, "secret"), false);
  assert.equal(isValidPaymentSignature({ ...ok, signature: undefined }, "secret"), false);
  assert.equal(isValidPaymentSignature(ok, "wrong"), false);
});

test("a missing secret never passes", () => {
  assert.equal(isValidPaymentSignature({ orderId: "a", paymentId: "b", signature: "" }, undefined), false);
  assert.equal(isValidWebhookSignature("{}", hmac("{}", "x"), ""), false);
});

test("webhook signature covers the exact body", () => {
  const signature = hmac('{"amount":19900}', "hook");
  assert.equal(isValidWebhookSignature('{"amount":19900}', signature, "hook"), true);
  assert.equal(isValidWebhookSignature('{"amount":1}', signature, "hook"), false);
});
