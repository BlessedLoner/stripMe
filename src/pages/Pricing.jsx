import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import LegalPageLayout from "./LegalPageLayout";
import { supabase } from "../lib/supabaseClient";

const formatPrice = (price) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    price,
  );

export default function Pricing() {
  const [packages, setPackages] = useState(null);

  // Show the same packages as the credit store, straight from the database
  useEffect(() => {
    let active = true;

    supabase
      .from("credit_packages")
      .select("id, name, credits, bonus_credits, price_usd")
      .eq("active", true)
      .order("credits", { ascending: true })
      .then(({ data, error }) => {
        if (!active) return;
        setPackages(error ? [] : data || []);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <LegalPageLayout>
      <div className="relative">
        <h1 className="text-4xl text-white">Pricing</h1>

        <h2 className="text-2xl text-white mt-8">How it works</h2>
        <p className="text-white/80 mt-2">
          StripPals uses credits. Sending a message costs one credit. You buy
          credits in packages from the{" "}
          <Link to="/credits" className="text-[#f2d0a9] underline">
            Credit Store
          </Link>
          . There is no subscription.
        </p>
        <ul className="list-disc list-inside text-white/80 mt-3 space-y-1">
          <li>All payments are one-off and non-recurring.</li>
          <li>All rates include VAT.</li>
          <li>
            We may change our packages and prices. The prices shown in the
            Credit Store at the time you buy are the ones that apply.
          </li>
          <li>
            The statutory cooling-off period cannot be claimed for this
            entertainment service.
          </li>
        </ul>

        <h2 className="text-2xl text-white mt-8">Credit packages</h2>
        {packages === null ? (
          <p className="text-white/60 mt-3">Loading packages…</p>
        ) : packages.length === 0 ? (
          <p className="text-white/80 mt-3">
            See the current packages and prices in the{" "}
            <Link to="/credits" className="text-[#f2d0a9] underline">
              Credit Store
            </Link>
            .
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-2xl border border-white/10">
            <table className="w-full text-left text-white text-sm sm:text-base">
              <thead className="bg-white/5 text-white/70">
                <tr>
                  <th className="px-4 py-3 font-semibold">Package</th>
                  <th className="px-4 py-3 font-semibold">Credits</th>
                  <th className="px-4 py-3 font-semibold">Price</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {packages.map((pkg) => (
                  <tr key={pkg.id}>
                    <td className="px-4 py-3">{pkg.name}</td>
                    <td className="px-4 py-3">
                      {pkg.credits}
                      {pkg.bonus_credits > 0 && (
                        <span className="text-[#f2d0a9]">
                          {" "}
                          + {pkg.bonus_credits} bonus
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {formatPrice(Number(pkg.price_usd))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <h2 className="text-2xl text-white mt-8">Payment methods</h2>
        <p className="text-white/80 mt-2">
          We accept Visa and Mastercard debit and credit cards. Payments are
          processed securely by our payment provider, and we never store your
          card details.
        </p>

        <p className="text-white/80 mt-6">
          Questions about billing? Email{" "}
          <a
            href="mailto:support@strippals.com"
            className="text-[#f2d0a9] underline"
          >
            support@strippals.com
          </a>
          .
        </p>
      </div>
    </LegalPageLayout>
  );
}
