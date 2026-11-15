import { Link } from "react-router-dom";
import Logo from "../assets/Logo.png";

const FOOTER_LINKS = [
  { to: "/protect", label: "Protect our children!" },
  { to: "/terms", label: "Terms of use" },
  { to: "/privacy", label: "Privacy" },
  { to: "/cookies", label: "Cookies" },
  { to: "/complaint", label: "Complaint policy" },
  { to: "/dmca", label: "DMCA" },
  { to: "/pricing", label: "Pricing" },
  { to: "/contact", label: "Contact" },
];

// Shared footer for the signed-in app and the legal pages
export default function SiteFooter({ className = "" }) {
  return (
    <footer
      className={`text-white py-10 sm:py-12 ${className}`}
      style={{
        background: "linear-gradient(135deg, #20070d 0%, #4a1c25 60%, #683039 100%)",
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-center items-center mb-7">
          <img src={Logo} alt="" className="w-10 h-10" />
          <span className="ml-2 text-xl font-serif font-semibold text-[#f2d0a9]">
            StripPals
          </span>
        </div>

        <nav
          className="flex flex-wrap justify-center items-center gap-x-5 gap-y-3 text-xs sm:text-sm text-white/60 mb-8"
          aria-label="Footer"
        >
          {FOOTER_LINKS.map(({ to, label }) => (
            <Link key={to} to={to} className="hover:text-white transition">
              {label}
            </Link>
          ))}
        </nav>

        <div className="border-t border-white/10 pt-6 text-center">
          <p className="text-white/40 text-xs">
            stripPals.com © {new Date().getFullYear()} All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
