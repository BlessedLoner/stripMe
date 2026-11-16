import React, { useEffect, useState } from "react";
import { LoveSpinner } from "../components/Spinner";
import "./RedirectPage.css";

// Shown while the app checks the login (AuthGate) and on /redirect.
// After 5 seconds it continues to /sign-up, as before.
const REDIRECT_MS = 5000;

const MESSAGES = [
  "Getting things ready for you",
  "Setting up your experience",
  "Almost there",
];

const RedirectPage = () => {
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    const redirectTimer = setTimeout(() => {
      window.location.href = "/sign-up";
    }, REDIRECT_MS);

    const messageTimer = setInterval(() => {
      setMessageIndex((i) => (i + 1) % MESSAGES.length);
    }, 1700);

    return () => {
      clearTimeout(redirectTimer);
      clearInterval(messageTimer);
    };
  }, []);

  return (
    <main
      className="rp-page fixed inset-0 z-[100] overflow-hidden flex items-center justify-center px-4 text-white"
      style={{
        background:
          "radial-gradient(circle at 85% 15%, rgba(247, 209, 170, 0.18), transparent 45%), linear-gradient(135deg, #14060a 0%, #2a0b13 45%, #4a1c25 80%, #683039 100%)",
      }}
    >
      {/* Slowly drifting lights */}
      <span className="rp-orb rp-orb--plum" aria-hidden="true" />
      <span className="rp-orb rp-orb--gold" aria-hidden="true" />
      <span className="rp-orb rp-orb--rose" aria-hidden="true" />

      <section className="rp-card relative z-10 w-full max-w-lg flex flex-col items-center text-center">
        <LoveSpinner size={132} color="#c0708c" ariaLabel="Loading StripPals" />

        <p className="mt-8 text-xs uppercase tracking-[0.3em] text-[#f2d0a9] font-semibold">
          StripPals
        </p>

        <h1
          key={messageIndex}
          className="rp-message mt-3 min-h-[3.75rem] sm:min-h-0 text-2xl sm:text-3xl font-serif font-semibold leading-tight"
          aria-live="polite"
        >
          {MESSAGES[messageIndex]}
          <span className="rp-dots" aria-hidden="true">
            <span>.</span>
            <span>.</span>
            <span>.</span>
          </span>
        </h1>

        <p className="mt-2 text-sm text-white/60">This only takes a moment.</p>

        <div
          className="mt-8 h-1.5 w-56 max-w-full rounded-full bg-white/10 overflow-hidden"
          aria-hidden="true"
        >
          <div
            className="rp-progress h-full rounded-full"
            style={{ animationDuration: `${REDIRECT_MS}ms` }}
          />
        </div>
      </section>
    </main>
  );
};

export default RedirectPage;
