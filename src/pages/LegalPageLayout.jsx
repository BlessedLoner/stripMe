// components/LegalPageLayout.jsx
import React from "react";
import SimpleHeader from "../components/SimpleHeader";
import SiteFooter from "../components/SiteFooter";

const LEGAL_BACKGROUND =
  "radial-gradient(circle at 85% 0%, rgba(247, 209, 170, 0.18), transparent 40%), linear-gradient(160deg, #20070d 0%, #2c0d15 45%, #4a1c25 100%)";

export default function LegalPageLayout({ title, children, lastUpdated }) {
  return (
    <div
      className="min-h-screen flex flex-col text-white"
      style={{ background: LEGAL_BACKGROUND }}
    >
      <SimpleHeader />

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        {title && (
          <h1 className="text-3xl sm:text-4xl font-serif font-semibold mb-2">
            {title}
          </h1>
        )}
        {lastUpdated && (
          <p className="text-sm text-white/50 mb-6">
            Last updated: {lastUpdated}
          </p>
        )}
        <div className="rounded-3xl border border-white/10 bg-white/[0.04] backdrop-blur p-5 sm:p-8 md:p-10 leading-relaxed break-words [&_h1]:font-serif [&_h1]:font-semibold [&_h1]:leading-tight [&_li]:leading-relaxed">
          {children}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
