import { useState, useEffect } from "react";
import {
  Coins,
  Check,
  Sparkles,
  MessageCircle,
  Lock,
  ShieldCheck,
  Mail,
} from "lucide-react";
import { supabase } from "../lib/supabaseClient"; // Assuming you have Supabase configured
import { useAuth } from "../context/AuthContext"; // Assuming you have auth context
import { LoveSpinner } from "../components/Spinner";
import SiteFooter from "../components/SiteFooter";
import PaymentCheckout from "../components/PaymentCheckout";
import { verifyPayment } from "../lib/payments";

const BUTTON_GRADIENT = "linear-gradient(110deg, #7d3f61, #a95f78 52%, #d4a574)";

function CreditStore() {
  const [currentBalance, setCurrentBalance] = useState(0);
  const [creditPackages, setCreditPackages] = useState([]);
  const [tenCreditPackage, setTenCreditPackage] = useState(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState(null);
  // Result shown after returning from a bank redirect (3-D Secure etc.)
  const [returnNotice, setReturnNotice] = useState(null);

  const [loading, setLoading] = useState(true);
  const [lastPurchaseDate, setLastPurchaseDate] = useState(null);

  const { user, session } = useAuth(); // Get current user from auth context

  const fetchUserBalance = async () => {
    if (!user) return;

    try {
      // Step 1: get user profile ID
      const { data: profile, error: profileError } = await supabase
        .from("user_profiles")
        .select("id")
        .eq("user_id", user.id)
        .single();

      if (profileError) throw profileError;

      // Step 2: get credit balance using profile ID
      const { data: credits, error: creditError } = await supabase
        .from("credits")
        .select("balance")
        .eq("user_id", profile.id)
        .single();

      if (creditError) throw creditError;

      setCurrentBalance(credits?.balance ?? 0);
    } catch (error) {
      console.error("Error fetching user balance:", error.message);
    }
  };

  // Fetch credit packages from database
  const fetchCreditPackages = async () => {
    try {
      const { data, error } = await supabase
        .from("credit_packages")
        .select("*")
        .eq("active", true) // ✅ correct column name
        .order("credits", { ascending: true });

      if (error) throw error;

      if (!data || data.length === 0) {
        console.warn("No active credit packages found");
        setCreditPackages([]);
        return;
      }

      // Separate 10-credit package from main packages
      const tenCreditPkg = data.find((pkg) => pkg.credits === 10);
      const mainPackages = data.filter((pkg) => pkg.credits !== 10);

      // Store 10-credit package separately
      if (tenCreditPkg) {
        setTenCreditPackage({
          id: tenCreditPkg.id,
          name: tenCreditPkg.name,
          credits: tenCreditPkg.credits,
          price: Number(tenCreditPkg.price_usd),
          bonus: tenCreditPkg.bonus_credits || 0,
          pricePerCredit: Number(tenCreditPkg.price_per_credit).toFixed(2),
          features: [
            `${tenCreditPkg.credits} Credits`,
            tenCreditPkg.bonus_credits > 0
              ? `${tenCreditPkg.bonus_credits} Bonus Credits`
              : "No Bonus Credits",
            "Instant Delivery",
            "Secure Payment",
          ],
        });
      }

      // Transform main packages
      const packages = mainPackages.map((pkg) => ({
        id: pkg.id,
        name: pkg.name,
        credits: pkg.credits,
        price: Number(pkg.price_usd),
        bonus: pkg.bonus_credits || 0,
        pricePerCredit: Number(pkg.price_per_credit).toFixed(2),
        popular: pkg.popular || false,
        features: [
          `${pkg.credits} Credits`,
          pkg.bonus_credits > 0
            ? `${pkg.bonus_credits} Bonus Credits`
            : "No Bonus Credits",
          "Instant Delivery",
          "Secure Payment",
        ],
      }));

      setCreditPackages(packages);
    } catch (error) {
      console.error("Error fetching credit packages:", error.message);
    }
  };

  // Fetch user's last purchase date
  const fetchLastPurchaseDate = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from("credit_transactions")
        .select("created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error && error.code !== "PGRST116") throw error;

      setLastPurchaseDate(data?.created_at || null);
    } catch (error) {
      console.error("Error fetching last purchase:", error);
      setLastPurchaseDate(null);
    }
  };

  const formatDate = (date) => {
    if (!date) return "—";
    return new Date(date).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const handlePurchase = (product) => {
    if (!user || !session?.access_token) {
      alert("Your login session has expired. Please log in again.");
      return;
    }

    setSelectedPackage(product);
    setShowPaymentModal(true);
  };

  const closePaymentModal = () => {
    setShowPaymentModal(false);
    setSelectedPackage(null);
  };

  // Format price display
  const formatPrice = (price) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
    }).format(price);
  };

  // Initialize data on component mount
  useEffect(() => {
    if (!user) return;

    const initializeData = async () => {
      setLoading(true);
      await Promise.all([
        fetchUserBalance(),
        fetchCreditPackages(),
        fetchLastPurchaseDate(),
      ]);
      setLoading(false);
    };

    initializeData();
  }, [user]);

  // If the payment provider sent the user back here (Paystack: ?reference=,
  // Flutterwave: ?tx_ref=), confirm the payment with our API before
  // showing anything. The URL's own "status" is never trusted.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const flutterwaveRef = params.get("tx_ref");
    const reference =
      flutterwaveRef || params.get("reference") || params.get("trxref");
    if (!reference) return;

    window.history.replaceState({}, document.title, window.location.pathname);
    setReturnNotice({ status: "verifying" });

    const provider = flutterwaveRef ? "flutterwave" : "paystack";
    verifyPayment(reference, { provider }).then(async (result) => {
      setReturnNotice(result);
      await Promise.all([fetchUserBalance(), fetchLastPurchaseDate()]);
    });
  }, []);

  if (loading) {
    return (
      <div className="bg-[#fffafc] flex items-center justify-center min-h-screen">
        <LoveSpinner size="large" color="#8b4b6b" />
      </div>
    );
  }

  return (
    <>
      <div className="bg-[#fffafc] text-gray-900 min-h-screen">
        {/* Hero */}
        <section
          className="relative pt-24 pb-14 sm:pb-16"
          style={{
            background:
              "radial-gradient(circle at 85% 15%, rgba(247, 209, 170, 0.25), transparent 45%), linear-gradient(135deg, #20070d 0%, #4a1c25 55%, #683039 100%)",
          }}
        >
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <p className="text-xs uppercase tracking-[0.2em] text-[#f2d0a9] font-semibold mb-3">
              Credit store
            </p>
            <h1 className="text-3xl sm:text-5xl font-serif font-semibold text-white mb-4">
              Buy credits, keep chatting
            </h1>
            <p className="text-base sm:text-lg text-white/70 max-w-2xl mx-auto mb-8">
              Credits let you send messages on StripPals. One message costs one
              credit. No subscription and no recurring charges.
            </p>

            <div className="inline-flex flex-col sm:flex-row items-center gap-3 sm:gap-6 rounded-3xl border border-white/10 bg-white/[0.06] backdrop-blur px-6 py-4">
              <div className="flex items-center gap-2 text-white/70">
                <Coins className="w-5 h-5 text-[#f2d0a9]" />
                <span className="text-sm font-medium">Current balance</span>
              </div>
              <span className="text-2xl font-bold text-white">
                {currentBalance} credits
              </span>
            </div>
          </div>
        </section>

        {returnNotice && (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
            <div
              role="status"
              className={`rounded-2xl border p-4 text-sm flex items-start justify-between gap-4 ${
                returnNotice.status === "success"
                  ? "bg-emerald-50 border-emerald-100 text-emerald-800"
                  : returnNotice.status === "pending" ||
                      returnNotice.status === "verifying"
                    ? "bg-amber-50 border-amber-100 text-amber-800"
                    : "bg-red-50 border-red-100 text-red-700"
              }`}
            >
              <span>
                {returnNotice.status === "verifying"
                  ? "Confirming your payment…"
                  : returnNotice.status === "success"
                    ? `Payment complete. ${returnNotice.credits_added || ""} credits have been added to your balance.`
                    : returnNotice.status === "pending"
                      ? "Your payment is still processing. Credits will be added automatically once it's confirmed."
                      : returnNotice.status === "abandoned"
                        ? "Payment cancelled. You weren't charged."
                        : returnNotice.error ||
                          "Your payment didn't go through. Please try again."}
              </span>
              {returnNotice.status !== "verifying" && (
                <button
                  onClick={() => setReturnNotice(null)}
                  className="opacity-60 hover:opacity-100"
                  aria-label="Dismiss"
                >
                  ×
                </button>
              )}
            </div>
          </div>
        )}

        {/* Packages */}
        <section className="py-12 sm:py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-10">
              <h2 className="text-2xl sm:text-3xl font-bold">
                Choose a credit package
              </h2>
              <p className="text-gray-500 mt-2">
                Buy only what you need. Bigger packages include bonus credits.
              </p>
            </div>

            {creditPackages.length === 0 && !tenCreditPackage ? (
              <div className="text-center py-14 rounded-3xl bg-white border border-gray-100">
                <h3 className="font-bold text-lg">
                  Packages are unavailable right now
                </h3>
                <p className="text-gray-500 text-sm mt-1">
                  Please check back shortly or contact support.
                </p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
                {creditPackages.map((pkg) => (
                  <article
                    key={pkg.id}
                    className={`relative flex flex-col rounded-3xl bg-white p-6 sm:p-7 border shadow-[0_8px_30px_rgba(50,20,35,0.06)] transition hover:-translate-y-1 hover:shadow-[0_18px_45px_rgba(80,30,55,0.14)] ${
                      pkg.popular
                        ? "border-[#8b4b6b] ring-2 ring-[#8b4b6b]/15"
                        : "border-gray-200/70"
                    }`}
                  >
                    {pkg.popular && (
                      <span
                        className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full px-3 py-1 text-xs font-bold text-white shadow-md"
                        style={{ backgroundImage: BUTTON_GRADIENT }}
                      >
                        Most popular
                      </span>
                    )}

                    <h3 className="text-lg font-semibold text-gray-900">
                      {pkg.name}
                    </h3>

                    <div className="mt-4 flex items-baseline gap-2">
                      <span className="text-4xl font-bold text-[#683039]">
                        {pkg.credits}
                      </span>
                      <span className="text-gray-500">credits</span>
                    </div>
                    {pkg.bonus > 0 && (
                      <p className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-emerald-600">
                        <Sparkles className="w-4 h-4" />+{pkg.bonus} bonus
                        credits
                      </p>
                    )}

                    <p className="mt-5 text-3xl font-bold text-gray-900">
                      {formatPrice(pkg.price)}
                    </p>

                    <ul className="mt-5 space-y-2.5 text-sm text-gray-600 flex-1">
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        {pkg.credits + pkg.bonus} messages
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        Added to your balance instantly
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-emerald-500" />
                        One-time payment
                      </li>
                    </ul>

                    <button
                      className="mt-6 w-full h-12 rounded-2xl text-white font-semibold shadow-md hover:shadow-lg active:scale-[0.98] transition"
                      style={{ backgroundImage: BUTTON_GRADIENT }}
                      onClick={() =>
                        handlePurchase({
                          id: pkg.id,
                          name: `${pkg.name} Package`,
                          price: pkg.price,
                          credits: pkg.credits + pkg.bonus,
                          type: "credit_package",
                        })
                      }
                    >
                      Buy {pkg.name}
                    </button>
                  </article>
                ))}
              </div>
            )}

            {/* Starter package */}
            {tenCreditPackage && (
              <div className="mt-8 rounded-3xl border border-gray-200/70 bg-white p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-5 shadow-[0_8px_30px_rgba(50,20,35,0.05)]">
                <div>
                  <h3 className="text-xl font-semibold">Just want to try it?</h3>
                  <p className="text-gray-500 mt-1 text-sm">
                    Get {tenCreditPackage.credits} credits for{" "}
                    {formatPrice(tenCreditPackage.price)} and send your first
                    messages.
                  </p>
                </div>
                <button
                  className="h-12 px-6 rounded-2xl font-semibold text-[#683039] border-2 border-[#683039]/20 hover:border-[#683039]/50 hover:bg-[#683039]/5 transition shrink-0"
                  onClick={() =>
                    handlePurchase({
                      id: tenCreditPackage.id,
                      name: `${tenCreditPackage.name} Package`,
                      price: tenCreditPackage.price,
                      credits:
                        tenCreditPackage.credits + tenCreditPackage.bonus,
                      type: "credit_package",
                    })
                  }
                >
                  Buy {tenCreditPackage.credits} credits
                </button>
              </div>
            )}
          </div>
        </section>

        {/* How credits work */}
        <section className="pb-12 sm:pb-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid sm:grid-cols-3 gap-4 sm:gap-6">
              {[
                {
                  icon: MessageCircle,
                  title: "1 credit = 1 message",
                  text: "Every message you send uses one credit. Reading replies is free.",
                },
                {
                  icon: Lock,
                  title: "Secure checkout",
                  text: "Payments are processed by our payment provider. We never store your card details.",
                },
                {
                  icon: ShieldCheck,
                  title: "No subscription",
                  text: "Each purchase is a one-time payment. Nothing renews automatically.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-3xl bg-white border border-gray-200/70 p-6"
                  >
                    <div className="w-11 h-11 rounded-2xl bg-[#683039]/10 flex items-center justify-center mb-4">
                      <Icon className="w-5 h-5 text-[#683039]" />
                    </div>
                    <h3 className="font-semibold">{item.title}</h3>
                    <p className="text-sm text-gray-500 mt-1">{item.text}</p>
                  </div>
                );
              })}
            </div>

            <p className="mt-8 text-center text-sm text-gray-500 flex items-center justify-center gap-2 flex-wrap">
              <Mail className="w-4 h-4" />
              Questions about a payment? Email{" "}
              <a
                href="mailto:support@strippals.com"
                className="font-semibold text-[#683039] hover:underline"
              >
                support@strippals.com
              </a>
            </p>
          </div>
        </section>
        {/* Payment modal */}
        {showPaymentModal && selectedPackage && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 animate-fadeIn">
            <div className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white p-6 shadow-2xl animate-slideUp">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">
                    Buy credits
                  </h2>
                  <p className="text-sm text-gray-500">Secure checkout</p>
                </div>
                <button
                  type="button"
                  onClick={closePaymentModal}
                  className="w-9 h-9 rounded-full text-2xl text-gray-500 hover:bg-gray-100 hover:text-gray-900 transition-colors"
                  aria-label="Close"
                >
                  ×
                </button>
              </div>

              <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4 mb-5 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-gray-900">
                    {selectedPackage.name}
                  </p>
                  <p className="text-sm text-gray-500">
                    {selectedPackage.credits} credits
                  </p>
                </div>
                <p className="text-lg font-bold text-gray-900">
                  {formatPrice(selectedPackage.price)}
                </p>
              </div>

              <PaymentCheckout
                packageInfo={selectedPackage}
                onPaid={(balance) => {
                  if (typeof balance === "number") setCurrentBalance(balance);
                  fetchLastPurchaseDate();
                }}
                onClose={() => {
                  closePaymentModal();
                  fetchUserBalance();
                }}
              />
            </div>
          </div>
        )}

        <SiteFooter />
      </div>
    </>
  );
}

export default CreditStore;
