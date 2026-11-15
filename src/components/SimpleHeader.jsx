// components/SimpleHeader.jsx
import React from "react";
import { Link } from "react-router-dom";
import Logo from "../assets/Logo.png";
import { useAuth } from "../context/AuthContext";

// Header for public pages (legal, pricing, contact)
export default function SimpleHeader() {
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-50 bg-[#14060a]/90 backdrop-blur-xl border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2">
          <img src={Logo} alt="" className="h-9 w-9" />
          <span className="text-lg font-serif font-semibold text-[#f2d0a9]">
            StripPals
          </span>
        </Link>

        {user ? (
          <Link
            to="/members"
            className="h-9 px-4 inline-flex items-center rounded-full text-sm font-semibold text-white/80 border border-white/15 hover:bg-white/10 transition"
          >
            Back to members
          </Link>
        ) : (
          <Link
            to="/sign-up?mode=signin"
            className="h-9 px-4 inline-flex items-center rounded-full text-sm font-semibold text-white shadow-md"
            style={{
              backgroundImage: "linear-gradient(110deg, #7d3f61, #a95f78 52%, #d4a574)",
            }}
          >
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}
