import { createAdminClient } from "@/lib/supabase/admin";
import { isValidWebhookSignature } from "@/lib/razorpay";

// Razorpay calls this after a payment, even if the user closed the tab before
// confirmPayment() ran. There's no login here: the signature proves who is calling.
export async function POST(request) {
  const rawBody = await request.text(); // the signature covers the exact bytes, so don't parse first
  const signature = request.headers.get("x-razorpay-signature");
  if (!isValidWebhookSignature(rawBody, signature, process.env.RAZORPAY_WEBHOOK_SECRET)) {
    return new Response("Invalid signature", { status: 401 });
  }

  const event = JSON.parse(rawBody);
  const payment = event.payload?.payment?.entity;
  if (event.event !== "payment.captured" || !payment?.order_id) return new Response("Ignored");

  const { error } = await createAdminClient().rpc("apply_razorpay_payment", {
    p_order_id: payment.order_id,
    p_payment_id: payment.id,
    p_amount_paise: payment.amount,
  });
  if (error) {
    console.error("[payments] webhook:", error.message);
    // Not one of our orders (or the account was deleted): retrying won't help.
    if (error.code === "P0002") return new Response("Unknown order");
    return new Response("Could not apply payment", { status: 500 }); // asks Razorpay to try again
  }
  return new Response("OK");
}
