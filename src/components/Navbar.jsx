import { useEffect, useState } from "react";
import { useNavigate, Link, NavLink, useLocation } from "react-router-dom";
import {
  Users,
  MessageCircle,
  Coins,
  Settings,
  LogOut,
  Menu,
  X,
  ShieldCheck,
} from "lucide-react";
import Logo from "../assets/Logo.png";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../context/AuthContext";
import LikesBell from "./LikesBell";

const NAV_ITEMS = [
  { to: "/members", label: "Members", icon: Users },
  { to: "/chat", label: "Chats", icon: MessageCircle },
  { to: "/credits", label: "Credits", icon: Coins },
  { to: "/settings", label: "Settings", icon: Settings },
];

const ADMIN_ITEM = { to: "/admin", label: "Admin", icon: ShieldCheck };

// Keeps the header's credit pill up to date and knows if the user is an admin
function useAccountSummary(user, pathname) {
  const [balance, setBalance] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;

    const load = async () => {
      const { data: profile } = await supabase
        .from("user_profiles")
        .select("id, role")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!profile) return;
      if (active) setIsAdmin(profile.role === "admin");

      const { data: credits } = await supabase
        .from("credits")
        .select("balance")
        .eq("user_id", profile.id)
        .maybeSingle();

      if (active) setBalance(credits?.balance ?? 0);
    };

    load();

    return () => {
      active = false;
    };
  }, [user, pathname]);

  return { balance, isAdmin };
}

function NavBar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { balance, isAdmin } = useAccountSummary(user, location.pathname);
  const navItems = isAdmin ? [...NAV_ITEMS, ADMIN_ITEM] : NAV_ITEMS;

  // Close the mobile menu whenever the page changes
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Logout error:", error.message);
      return;
    }

    navigate("/home", { replace: true });
  };

  const linkClass = ({ isActive }) =>
    `inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium transition-colors ${
      isActive
        ? "bg-white/10 text-[#f2d0a9]"
        : "text-white/70 hover:text-white hover:bg-white/5"
    }`;

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-[#14060a]/90 backdrop-blur-xl border-b border-white/10">
      <nav
        className="max-w-7xl mx-auto px-4 lg:px-8 h-16 flex items-center justify-between gap-4"
        aria-label="Main"
      >
        {/* Brand */}
        <Link to="/members" className="flex items-center gap-2 shrink-0">
          <img className="h-9 w-9" src={Logo} alt="" />
          <span className="text-lg font-serif font-semibold text-[#f2d0a9]">
            StripPals
          </span>
        </Link>

        {/* Desktop links */}
        <div className="hidden md:flex items-center gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink key={item.to} to={item.to} className={linkClass}>
                <Icon className="w-4 h-4" />
                {item.label}
              </NavLink>
            );
          })}
        </div>

        {/* Right side */}
        <div className="flex items-center gap-2">
          {user && <LikesBell />}
          <Link
            to="/credits"
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-sm font-semibold text-white shadow-md"
            style={{
              backgroundImage: "linear-gradient(110deg, #7d3f61, #a95f78 52%, #d4a574)",
            }}
            aria-label={`${balance ?? 0} credits. Buy credits`}
          >
            <Coins className="w-4 h-4" />
            {balance ?? "–"}
          </Link>

          <button
            onClick={handleLogout}
            className="hidden md:inline-flex w-9 h-9 items-center justify-center rounded-full text-white/60 hover:text-white hover:bg-white/10 transition"
            aria-label="Log out"
            title="Log out"
          >
            <LogOut className="w-4 h-4" />
          </button>

          <button
            onClick={() => setMenuOpen((open) => !open)}
            className="md:hidden w-9 h-9 inline-flex items-center justify-center rounded-full text-white/80 hover:bg-white/10 transition"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </nav>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="md:hidden border-t border-white/10 bg-[#14060a]/95 px-4 py-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-colors ${
                    isActive
                      ? "bg-white/10 text-[#f2d0a9]"
                      : "text-white/75 hover:bg-white/5"
                  }`
                }
              >
                <Icon className="w-5 h-5" />
                {item.label}
              </NavLink>
            );
          })}

          <div className="border-t border-white/10 my-2" />

          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 px-4 py-3 rounded-xl font-medium text-white/75 hover:bg-white/5 hover:text-red-300 transition-colors"
          >
            <LogOut className="w-5 h-5" />
            Log out
          </button>
        </div>
      )}
    </header>
  );
}

export default NavBar;
