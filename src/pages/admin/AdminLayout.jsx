// Shared shell + small UI pieces for the admin pages.
import { Link, NavLink } from "react-router-dom";
import {
  ArrowLeft,
  UserRound,
  Users,
  MapPinned,
  X,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import Logo from "../../assets/Logo.png";
import { cardCls, badgeCls } from "./adminUi";

const ADMIN_TABS = [
  { to: "/admin", label: "Profiles", icon: UserRound, end: true },
  { to: "/admin/users", label: "Users", icon: Users, end: true },
  { to: "/admin/cities", label: "Cities", icon: MapPinned, end: true },
];

const HERO_STYLE = {
  background:
    "radial-gradient(circle at 85% 15%, rgba(247, 209, 170, 0.25), transparent 45%), linear-gradient(135deg, #20070d 0%, #4a1c25 55%, #683039 100%)",
};

/**
 * Page shell: admin header bar with tabs, dark plum hero, light content area.
 * `belowSiteHeader` adds top padding when the main (fixed, h-16) site header
 * is also shown on the route.
 */
export default function AdminLayout({
  eyebrow = "Admin",
  title,
  subtitle,
  actions,
  heroExtra,
  belowSiteHeader = false,
  children,
}) {
  const tabCls = ({ isActive }) =>
    `inline-flex items-center gap-2 h-10 px-3 sm:px-4 rounded-xl text-sm font-medium whitespace-nowrap transition ${
      isActive
        ? "bg-white/15 text-white"
        : "text-white/65 hover:text-white hover:bg-white/10"
    }`;

  return (
    <div
      className={`min-h-screen bg-[#fffafc] text-gray-900 overflow-x-hidden ${
        belowSiteHeader ? "pt-16" : ""
      }`}
    >
      {/* Admin header bar */}
      <header className="bg-[#14060a] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 lg:px-8 min-h-16 py-2 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Link to="/admin" className="flex items-center gap-2 shrink-0">
            <img className="h-9 w-9" src={Logo} alt="" />
            <span className="text-lg font-serif font-semibold text-[#f2d0a9]">
              StripPals
            </span>
            <span className="ml-1 rounded-full bg-[#d4a574]/20 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.15em] text-[#f2d0a9]">
              Admin
            </span>
          </Link>

          <Link
            to="/members"
            className="ml-auto inline-flex items-center gap-1.5 h-10 px-3 rounded-xl text-sm text-white/70 hover:text-white hover:bg-white/10 transition sm:order-last"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to site</span>
          </Link>

          <nav
            aria-label="Admin sections"
            className="w-full sm:w-auto sm:flex-1 flex items-center gap-1 overflow-x-auto -mx-1 px-1"
          >
            {ADMIN_TABS.map((tab) => {
              const Icon = tab.icon;
              return (
                <NavLink key={tab.to} to={tab.to} end={tab.end} className={tabCls}>
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </NavLink>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section style={HERO_STYLE}>
        <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8 sm:py-10">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-[0.2em] text-[#f2d0a9] font-semibold">
                {eyebrow}
              </p>
              <h1 className="mt-2 text-3xl sm:text-4xl font-serif font-semibold text-white break-words">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-2 text-white/65 max-w-2xl">{subtitle}</p>
              )}
            </div>
            {actions && (
              <div className="flex flex-wrap items-center gap-2">{actions}</div>
            )}
          </div>
          {heroExtra && <div className="mt-6">{heroExtra}</div>}
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 lg:px-8 py-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}

export function Badge({ tone = "neutral", children, className = "" }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${
        badgeCls[tone] || badgeCls.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}

export function Card({ className = "", children }) {
  return <div className={`${cardCls} ${className}`}>{children}</div>;
}

export function LoadingState({ label = "Loading…", compact = false }) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 text-gray-500 ${
        compact ? "py-6" : "py-16"
      }`}
      role="status"
    >
      <Loader2 className="w-7 h-7 animate-spin text-[#8b4b6b]" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-4">
      {Icon && (
        <div className="w-14 h-14 rounded-2xl bg-[#8b4b6b]/10 flex items-center justify-center mb-4">
          <Icon className="w-6 h-6 text-[#8b4b6b]" />
        </div>
      )}
      <p className="font-semibold text-gray-900">{title}</p>
      {children && (
        <p className="mt-1 text-sm text-gray-500 max-w-md">{children}</p>
      )}
    </div>
  );
}

export function ErrorBanner({ children, onDismiss }) {
  return (
    <div
      role="alert"
      className="mb-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-red-800"
    >
      <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
      <div className="flex-1 text-sm break-words">{children}</div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 -m-1 p-1 rounded-lg text-red-500 hover:bg-red-100 hover:text-red-700"
          aria-label="Dismiss"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

/** Modal frame: header with title + close, scrollable body, optional footer. */
export function Modal({ title, icon: Icon, onClose, footer, maxWidth = "max-w-2xl", children }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-[#14060a]/60 backdrop-blur-sm p-0 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        className={`w-full ${maxWidth} max-h-[92vh] sm:max-h-[90vh] flex flex-col bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden`}
      >
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-gray-100">
          <h2 className="flex items-center gap-2 text-lg sm:text-xl font-serif font-semibold text-gray-900 min-w-0">
            {Icon && <Icon className="w-5 h-5 text-[#8b4b6b] shrink-0" />}
            <span className="truncate">{title}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5">{children}</div>
        {footer && (
          <div className="flex flex-wrap justify-end gap-2 px-5 sm:px-6 py-4 border-t border-gray-100 bg-gray-50/60">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/** Labelled group inside a form. */
export function FormSection({ title, description, icon: Icon, children }) {
  return (
    <section className="rounded-2xl border border-gray-200/70 bg-white p-4 sm:p-5">
      <div className="mb-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.12em] text-[#683039]">
          {Icon && <Icon className="w-4 h-4" />}
          {title}
        </h3>
        {description && (
          <p className="mt-1 text-xs text-gray-500">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}

/** Page buttons; same windowing as the original pages (max 10 numbers). */
export function Pagination({ currentPage, totalPages, onPrev, onNext, onPage }) {
  const btn =
    "inline-flex items-center justify-center h-10 px-4 rounded-xl border border-gray-200 bg-white text-sm font-medium text-gray-700 transition hover:border-[#8b4b6b]/40 hover:text-[#8b4b6b] disabled:opacity-40 disabled:cursor-not-allowed";
  return (
    <div className="flex justify-center items-center gap-2 mt-6 flex-wrap">
      <button onClick={onPrev} disabled={currentPage === 1} className={btn}>
        Previous
      </button>
      <div className="flex gap-1 flex-wrap justify-center">
        {Array.from({ length: Math.min(totalPages, 10) }, (_, i) => {
          let pageNum;
          if (totalPages <= 10) {
            pageNum = i + 1;
          } else if (currentPage <= 6) {
            pageNum = i + 1;
          } else if (currentPage >= totalPages - 5) {
            pageNum = totalPages - 9 + i;
          } else {
            pageNum = currentPage - 5 + i;
          }

          if (pageNum < 1 || pageNum > totalPages) return null;

          return (
            <button
              key={pageNum}
              onClick={() => onPage(pageNum)}
              aria-current={currentPage === pageNum ? "page" : undefined}
              className={`w-10 h-10 rounded-xl text-sm font-medium transition ${
                currentPage === pageNum
                  ? "bg-[#683039] text-white shadow-sm"
                  : "bg-white border border-gray-200 text-gray-700 hover:border-[#8b4b6b]/40 hover:text-[#8b4b6b]"
              }`}
            >
              {pageNum}
            </button>
          );
        })}
      </div>
      <button
        onClick={onNext}
        disabled={currentPage === totalPages}
        className={btn}
      >
        Next
      </button>
    </div>
  );
}
