"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { APP_NAME } from "@/lib/brand";
import { PREMIUM_PRICE } from "@/lib/premium";
import { createOrder, fetchPayment, isValidPaymentSignature } from "@/lib/razorpay";

// Step 1: create the order. The price comes from our code, never from the browser.
export async function startPayment() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  try {
    const order = await createOrder(PREMIUM_PRICE * 100); // Razorpay counts in paise
    const { error } = await createAdminClient()
      .from("payments")
      .insert({ order_id: order.id, user_id: user.id, amount_paise: order.amount });
    if (error) throw new Error(error.message);

    return {
      options: {
        key: process.env.RAZORPAY_KEY_ID, // the key ID is public; the secret never leaves the server
        order_id: order.id,
        amount: order.amount,
        currency: order.currency,
        name: APP_NAME,
        description: "Premium · 30 days",
        prefill: { email: user.email },
      },
    };
  } catch (e) {
    console.error("[payments] could not start:", e.message);
    return { error: "Couldn't start the payment. Please try again." };
  }
}

// Step 2: the browser says it paid. Trust nothing it sends until it's checked.
export async function confirmPayment({ orderId, paymentId, signature }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  // Row-level security means this only finds the user's own orders
  const supabase = await createClient();
  const { data: order } = await supabase
    .from("payments")
    .select("order_id")
    .eq("order_id", String(orderId))
    .maybeSingle();

  const valid =
    order &&
    isValidPaymentSignature({ orderId: order.order_id, paymentId, signature }, process.env.RAZORPAY_KEY_SECRET);
  if (!valid) return { error: "We couldn't verify this payment." };

  try {
    const payment = await fetchPayment(paymentId);
    // Approved by the bank but not collected yet: the webhook will finish the job
    if (payment.status !== "captured" || payment.order_id !== order.order_id) return { pending: true };

    const { error } = await createAdminClient().rpc("apply_razorpay_payment", {
      p_order_id: order.order_id,
      p_payment_id: payment.id,
      p_amount_paise: payment.amount,
    });
    if (error) throw new Error(error.message);
  } catch (e) {
    console.error("[payments] could not confirm:", e.message);
    return { pending: true };
  }
  refresh();
  return { paid: true };
}
