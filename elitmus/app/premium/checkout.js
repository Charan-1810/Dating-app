"use client";

import { useState } from "react";
import { confirmPayment, startPayment } from "./actions";
import { PREMIUM_PRICE } from "@/lib/premium";
import { CheckIcon, ShieldIcon, SparklesIcon } from "@/components/icons";

// Load Razorpay's checkout only when someone wants to pay
function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = resolve;
    script.onerror = () => {
      script.remove(); // so that trying again loads it again
      reject(new Error("Razorpay did not load"));
    };
    document.body.appendChild(script);
  });
}

export function Checkout({ testMode }) {
  const [status, setStatus] = useState("idle"); // "idle" | "busy" | "pending"
  const [error, setError] = useState(null);

  function stop(message = null) {
    setStatus("idle");
    setError(message);
  }

  async function pay() {
    setStatus("busy");
    setError(null);
    try {
      const [order] = await Promise.all([startPayment(), loadRazorpay()]);
      if (order.error) return stop(order.error);

      new window.Razorpay({
        ...order.options,
        modal: { ondismiss: () => stop() },
        handler: async (response) => {
          try {
            const result = await confirmPayment({
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            });
            if (result.error) stop(result.error);
            else if (result.pending) setStatus("pending");
          } catch {
            setStatus("pending"); // they paid, so never invite them to pay twice
          }
        },
      }).open();
    } catch {
      stop("Couldn't open the payment window. Check your connection and try again.");
    }
  }

  if (status === "pending") {
    return (
      <p role="status" className="p-4 text-sm leading-relaxed">
        We&apos;ve received your payment and are confirming it. Premium turns on by itself, usually within a few
        minutes. Refresh this page to check, and please don&apos;t pay again.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3 p-3">
      <button onClick={pay} disabled={status === "busy"} className="btn btn-accent w-full py-3.5 text-[15px]">
        <SparklesIcon className="size-4" />
        {status === "busy" ? "Processing…" : `Get Premium · ₹${PREMIUM_PRICE} for 30 days`}
      </button>
      <p className="text-center text-xs text-muted">One payment, no automatic renewal. Secured by Razorpay.</p>
      {testMode && (
        <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-900">
          <ShieldIcon className="mt-0.5 size-4 shrink-0" />
          Test mode: no money is charged. Use one of Razorpay&apos;s test cards, not a real one.
        </p>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

export function Included({ children }) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-sage-soft text-sage">
        <CheckIcon className="size-3" />
      </span>
      <span>{children}</span>
    </li>
  );
}
