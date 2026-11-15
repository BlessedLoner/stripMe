import { useState, useEffect, useMemo } from "react";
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
import { loadStripe } from "@stripe/stripe-js";
import { Elements } from "@stripe/react-stripe-js";
import StripePaymentForm from "../components/StripePaymentForm";

// const stripePromise = loadStripe(
//   import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY,
// );

const stripeKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;

console.log("Stripe key exists:", !!stripeKey);
console.log("Stripe key prefix:", stripeKey?.slice(0, 7));

const stripePromise = stripeKey ? loadStripe(stripeKey) : null;

const BUTTON_GRADIENT = "linear-gradient(110deg, #7d3f61, #a95f78 52%, #d4a574)";

function CreditStore() {
  const [currentBalance, setCurrentBalance] = useState(0);
  const [creditPackages, setCreditPackages] = useState([]);
  const [tenCreditPackage, setTenCreditPackage] = useState(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);

  const [selectedPackage, setSelectedPackage] = useState(null);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [clientSecret, setClientSecret] = useState(null);

  const [paymentPackage, setPaymentPackage] = useState(null);
  const [paymentLoading, setPaymentLoading] = useState(false);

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

  // Stripe integration function
  const buyCredits = async (packageId) => {
    if (!user) {
      alert("Please login to purchase credits");
      return;
    }

    try {
      // Get user profile ID
      const { data: profileData, error: profileError } = await supabase
        .from("user_profiles")
        .select("id")
        .eq("user_id", user.id)
        .single();

      if (profileError) throw profileError;

      const res = await fetch(
        "https://operator-api-production-de23.up.railway.app/payments/create-session",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${user.token}`, // Add auth token if needed
          },
          body: JSON.stringify({
            user_profile_id: profileData.id,
            package_id: packageId,
          }),
        },
      );

      const data = await res.json();

      if (data.url) {
        window.location.href = data.url; // redirect to Stripe
      } else {
        throw new Error("No payment URL received");
      }
    } catch (error) {
      console.error("Error initiating purchase:", error);
      alert("Failed to initiate purchase. Please try again.");
    }
  };

  // ==========================================
  // CREATE STRIPE PAYMENT INTENT
  // ==========================================
  const createPaymentIntent = async (packageId) => {
    if (!user) {
      throw new Error("Please login to purchase credits");
    }

    if (!session?.access_token) {
      throw new Error("Your login session has expired. Please log in again.");
    }

    console.log("💳 Creating PaymentIntent for package:", packageId);

    const res = await fetch(
      "https://operator-api-production-de23.up.railway.app/payments/create-payment-intent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          package_id: packageId,
        }),
      },
    );

    const data = await res.json();

    console.log("💳 PaymentIntent created:", {
      success: data.success,
      paymentIntentId: data.paymentIntentId,
      package: data.package,
    });

    if (!res.ok) {
      throw new Error(data.error || "Failed to create payment");
    }

    if (!data.clientSecret) {
      throw new Error("Payment client secret was not returned");
    }

    return data;
  };

  // Handle purchase button click
  // const handlePurchase = async (product) => {
  //   setSelectedProduct(product);

  //   if (product.type === "credit_package") {
  //     // Use Stripe for credit packages
  //     await buyCredits(product.id);
  //   } else if (product.type === "subscription") {
  //     // Handle subscription purchase
  //   }
  // };

  const handlePurchase = (product) => {
    if (!user) {
      alert("Please login to purchase credits");
      return;
    }

    if (!session?.access_token) {
      alert("Your login session has expired. Please log in again.");
      return;
    }

    // Just open the payment modal.
    // DO NOT create a PaymentIntent here.
    setSelectedPackage(product);
    setShowPaymentModal(true);
    setClientSecret(null);
    setIsProcessingPayment(false);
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

  // Check for successful payment return (when user returns from Stripe)
  useEffect(() => {
    const checkPaymentStatus = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const sessionId = urlParams.get("session_id");
      const success = urlParams.get("success");

      if (sessionId && success === "true") {
        // Refresh user balance after successful payment
        await Promise.all([
          fetchUserBalance(),
          fetchLastPurchaseDate(), // 👈 refresh after purchase
        ]);

        setShowSuccessModal(true);

        // Clean URL
        window.history.replaceState(
          {},
          document.title,
          window.location.pathname,
        );
      }
    };

    checkPaymentStatus();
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
        {/* Payment Modal - Opens instantly */}
        {showPaymentModal && selectedPackage && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 animate-fadeIn">
            <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl animate-slideUp">
              {/* Header */}
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">
                    Purchase Credits
                  </h2>
                  <p className="text-sm text-gray-500">
                    {selectedPackage.credits} credits • Secure payment
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowPaymentModal(false);
                    setSelectedPackage(null);
                    setClientSecret(null);
                  }}
                  className="text-2xl text-gray-500 hover:text-gray-900 transition-colors"
                >
                  ×
                </button>
              </div>

              {/* Package Summary */}
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 mb-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-gray-900">
                      {selectedPackage.name}
                    </p>
                    <p className="text-sm text-gray-500">
                      {selectedPackage.credits} credits
                    </p>
                  </div>
                  <p className="text-lg font-bold text-gray-900">
                    ${selectedPackage.price.toFixed(2)}
                  </p>
                </div>
              </div>

              {/* Stripe Payment Form - Only shows when clientSecret is ready */}
              {/* Stripe Payment Form */}
              <Elements
                stripe={stripePromise}
                options={{
                  appearance: {
                    theme: "stripe",
                  },
                }}
              >
                <StripePaymentForm
                  packageInfo={selectedPackage}
                  createPaymentIntent={createPaymentIntent}
                  onSuccess={async (paymentIntent) => {
                    console.log("✅ Payment completed:", paymentIntent?.id);

                    setShowPaymentModal(false);
                    setSelectedPackage(null);
                    setClientSecret(null);

                    // Give the webhook a moment to process
                    // the successful payment before refreshing.
                    setTimeout(async () => {
                      await fetchUserBalance();
                      await fetchLastPurchaseDate();
                    }, 1500);
                  }}
                  onCancel={() => {
                    setShowPaymentModal(false);
                    setSelectedPackage(null);
                    setClientSecret(null);
                  }}
                />
              </Elements>
            </div>
          </div>
        )}

        <SiteFooter />
      </div>
    </>
  );
}

export default CreditStore;
