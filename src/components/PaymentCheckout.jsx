import { useEffect, useRef, useState } from "react";
import { Lock, CheckCircle2, Clock, XCircle, Loader2 } from "lucide-react";
import {
  getPaymentProvider,
  loadPopupScript,
  startCheckout,
  verifyPayment,
} from "../lib/payments";

const BUTTON_GRADIENT = "linear-gradient(110deg, #7d3f61, #a95f78 52%, #d4a574)";

const formatPrice = (price) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(price);

// Payment step inside the credit store's modal. Opens the popup of
// whichever gateway the server has switched on (Paystack or Flutterwave).
// phase: idle -> starting -> open -> verifying -> success | pending | failed | cancelled
export default function PaymentCheckout({ packageInfo, onPaid, onClose }) {
  const [phase, setPhase] = useState("idle");
  const [message, setMessage] = useState("");
  const [creditsAdded, setCreditsAdded] = useState(0);
  const mounted = useRef(true);
  const verifying = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const finish = async (provider, reference) => {
    if (verifying.current) return;
    verifying.current = true;
    setPhase("verifying");
    const result = await verifyPayment(reference, { provider });
    verifying.current = false;
    if (!mounted.current) return;

    if (result.status === "success") {
      setCreditsAdded(result.credits_added || packageInfo.credits);
      setPhase("success");
      onPaid?.(result.balance);
    } else if (result.status === "pending") {
      setPhase("pending");
    } else if (result.status === "abandoned") {
      setPhase("cancelled");
    } else {
      setMessage(
        result.error ||
          "Your payment didn't go through. You haven't been charged credits; please try again or use another card.",
      );
      setPhase("failed");
    }
  };

  const startPayment = async () => {
    setPhase("starting");
    setMessage("");

    try {
      const provider = await getPaymentProvider();
      const [data] = await Promise.all([
        startCheckout(provider, packageInfo.id),
        loadPopupScript(provider),
      ]);
      if (!mounted.current) return;

      setPhase("open");

      if (provider === "flutterwave") {
        const modal = window.FlutterwaveCheckout({
          ...data.checkout,
          // Called when the payment completes (modal still open)
          callback: () => {
            modal?.close?.();
            finish(provider, data.reference);
          },
          // Called when the window closes; `incomplete` is true if unpaid
          onclose: (incomplete) => {
            if (incomplete && mounted.current && !verifying.current) {
              setPhase("cancelled");
            }
          },
        });
        return;
      }

      const popup = new window.PaystackPop();
      popup.resumeTransaction(data.access_code, {
        onSuccess: () => finish(provider, data.reference),
        onCancel: () => {
          if (mounted.current) setPhase("cancelled");
        },
        onError: (err) => {
          if (!mounted.current) return;
          setMessage(err?.message || "The payment window had a problem.");
          setPhase("failed");
        },
      });
    } catch (err) {
      if (!mounted.current) return;
      setMessage(err.message || "Could not start the payment.");
      setPhase("failed");
    }
  };

  if (phase === "success") {
    return (
      <div className="text-center py-4">
        <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto mb-3" />
        <h3 className="text-xl font-bold text-gray-900">Payment complete</h3>
        <p className="text-gray-500 mt-1">
          {creditsAdded} credits have been added to your balance.
        </p>
        <button
          onClick={onClose}
          className="mt-6 w-full h-12 rounded-2xl text-white font-semibold"
          style={{ backgroundImage: BUTTON_GRADIENT }}
        >
          Start chatting
        </button>
      </div>
    );
  }

  if (phase === "pending") {
    return (
      <div className="text-center py-4">
        <Clock className="w-14 h-14 text-amber-500 mx-auto mb-3" />
        <h3 className="text-xl font-bold text-gray-900">Payment processing</h3>
        <p className="text-gray-500 mt-1">
          Your bank is still confirming the payment. Your credits will be
          added automatically as soon as it's confirmed.
        </p>
        <button
          onClick={onClose}
          className="mt-6 w-full h-12 rounded-2xl border border-gray-200 font-semibold text-gray-700"
        >
          Close
        </button>
      </div>
    );
  }

  const busy = phase === "starting" || phase === "open" || phase === "verifying";

  return (
    <div>
      {(phase === "failed" || phase === "cancelled") && (
        <div
          role="alert"
          className={`mb-4 flex gap-2 rounded-2xl p-3 text-sm ${
            phase === "failed"
              ? "bg-red-50 text-red-700 border border-red-100"
              : "bg-gray-50 text-gray-600 border border-gray-200"
          }`}
        >
          <XCircle className="w-5 h-5 shrink-0" />
          <span>
            {phase === "cancelled"
              ? "Payment cancelled. You weren't charged."
              : message}
          </span>
        </div>
      )}

      <button
        onClick={startPayment}
        disabled={busy}
        className="w-full h-12 rounded-2xl text-white font-semibold shadow-md inline-flex items-center justify-center gap-2 disabled:opacity-70"
        style={{ backgroundImage: BUTTON_GRADIENT }}
      >
        {busy ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            {phase === "verifying" ? "Confirming payment…" : "Opening secure checkout…"}
          </>
        ) : (
          <>
            <Lock className="w-4 h-4" />
            Pay securely {formatPrice(packageInfo.price)}
          </>
        )}
      </button>

      <p className="mt-3 text-center text-xs text-gray-500">
        Card payment in a secure window from our payment provider. We never
        see or store your card details.
      </p>

      <button
        onClick={onClose}
        disabled={phase === "verifying"}
        className="mt-3 w-full h-11 rounded-2xl text-sm font-semibold text-gray-500 hover:text-gray-800"
      >
        Cancel
      </button>
    </div>
  );
}
