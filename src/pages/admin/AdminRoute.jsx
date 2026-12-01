import { Navigate } from "react-router-dom";
import { LoveSpinner } from "../../components/Spinner";

export default function AdminRoute({ user, profile, children }) {
  if (!user) return <Navigate to="/sign-up?mode=signin" replace />;

  // ⛔ Wait until profile loads
  if (!profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#fffafc]">
        <LoveSpinner size="large" color="#8b4b6b" />
      </div>
    );
  }

  if (profile.role !== "admin") {
    return <Navigate to="/" replace />;
  }

  return children;
}
