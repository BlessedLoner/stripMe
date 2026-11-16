// Helpers for the credit checkout (talks to operator-api, never to the
// payment provider directly; the secret key lives only on the server).
import { authFetch } from "./authFetch";

export const API_URL = (
  import.meta.env.VITE_API_URL ||
  "https://operator-api-production-de23.up.railway.app"
).replace(/\/$/, "");

// Official Paystack Popup (InlineJS v2), loaded only when someone pays.
const POPUP_SCRIPT = "https://js.paystack.co/v2/inline.js";
let popupScriptPromise = null;

export function loadPopupScript() {
  if (window.PaystackPop) return Promise.resolve();
  if (popupScriptPromise) return popupScriptPromise;

  popupScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = POPUP_SCRIPT;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      popupScriptPromise = null;
      reject(new Error("Could not load the secure checkout."));
    };
    document.head.appendChild(script);
  });

  return popupScriptPromise;
}

export async function startCheckout(packageId) {
  const res = await authFetch(`${API_URL}/payments/paystack/initialize`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ package_id: packageId }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_code) {
    throw new Error(data.error || "Could not start the payment.");
  }
  return data;
}

// Ask our API (which asks the payment provider) whether a payment went
// through. Retries a few times while the payment is still processing.
export async function verifyPayment(
  reference,
  { attempts = 5, delayMs = 3000 } = {},
) {
  let last = { status: "pending" };

  for (let i = 0; i < attempts; i++) {
    const res = await authFetch(
      `${API_URL}/payments/paystack/verify/${encodeURIComponent(reference)}`,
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
