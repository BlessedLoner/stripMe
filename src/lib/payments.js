// Helpers for the credit checkout (talks to operator-api, never to the
// payment provider's API directly; secret keys live only on the server).
import { authFetch } from "./authFetch";

export const API_URL = (
  import.meta.env.VITE_API_URL ||
  "https://operator-api-production-de23.up.railway.app"
).replace(/\/$/, "");

// Official popup scripts, loaded only when someone pays.
const POPUP_SCRIPTS = {
  paystack: { src: "https://js.paystack.co/v2/inline.js", ready: () => window.PaystackPop },
  flutterwave: { src: "https://checkout.flutterwave.com/v3.js", ready: () => window.FlutterwaveCheckout },
};
const scriptPromises = {};

export function loadPopupScript(provider) {
  const script = POPUP_SCRIPTS[provider];
  if (!script) return Promise.reject(new Error("Unknown payment provider."));
  if (script.ready()) return Promise.resolve();
  if (scriptPromises[provider]) return scriptPromises[provider];

  scriptPromises[provider] = new Promise((resolve, reject) => {
    const el = document.createElement("script");
    el.src = script.src;
    el.async = true;
    el.onload = () => resolve();
    el.onerror = () => {
      delete scriptPromises[provider];
      reject(new Error("Could not load the secure checkout."));
    };
    document.head.appendChild(el);
  });

  return scriptPromises[provider];
}

// Which gateway the server has switched on (PAYMENT_PROVIDER in Railway).
let providerPromise = null;
export function getPaymentProvider() {
  if (!providerPromise) {
    providerPromise = fetch(`${API_URL}/payments/checkout/provider`)
      .then((res) => (res.ok ? res.json() : {}))
      .then((data) => (data.provider === "flutterwave" ? "flutterwave" : "paystack"))
      .catch(() => {
        providerPromise = null;
        return "paystack";
      });
  }
  return providerPromise;
}

export async function startCheckout(provider, packageId) {
  const res = await authFetch(`${API_URL}/payments/${provider}/initialize`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ package_id: packageId }),
  });

  const data = await res.json().catch(() => ({}));
  const ready = provider === "flutterwave" ? data.checkout : data.access_code;
  if (!res.ok || !ready) {
    throw new Error(data.error || "Could not start the payment.");
  }
  return data;
}

// Ask our API (which asks the payment provider) whether a payment went
// through. Retries a few times while the payment is still processing.
export async function verifyPayment(
  reference,
  { provider = "paystack", attempts = 5, delayMs = 3000 } = {},
) {
  let last = { status: "pending" };

  for (let i = 0; i < attempts; i++) {
    const res = await authFetch(
      `${API_URL}/payments/${provider}/verify/${encodeURIComponent(reference)}`,
    );
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      return {
        status: "error",
        error: data.error || "Could not check your payment.",
      };
    }

    last = data;
    if (data.status !== "pending") return data;

    await new Promise((r) => setTimeout(r, delayMs));
  }

  return last;
}
