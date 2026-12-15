// frontend/src/components/Layout.jsx
import { Outlet, Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-white p-6 flex flex-col justify-between sticky top-0 h-screen shrink-0">
        <div>
          <h2 className="text-xl font-bold mb-8">EduNova AI</h2>
          <nav className="flex flex-col space-y-4">
            <Link to="/" className="hover:text-blue-400 transition-colors">
              Dashboard
            </Link>
            <Link
              to="/students"
              className="hover:text-blue-400 transition-colors"
            >
              Students
            </Link>
            <Link
              to="/curriculum"
              className="hover:text-blue-400 transition-colors"
            >
              Curriculum
            </Link>
            <Link
              to="/batches"
              className="hover:text-blue-400 transition-colors"
            >
              Batches
            </Link>
          </nav>
        </div>

        {/* Account & Logout Footer */}
        <div className="pt-6 border-t border-slate-700 space-y-3">
          <div className="text-xs text-slate-400 truncate">
            <p className="font-medium text-slate-200 truncate">
              {user?.full_name || user?.email}
            </p>
            {user?.full_name && <p className="truncate">{user.email}</p>}
          </div>

          <Link
            to="/change-password"
            className="block text-sm text-slate-300 hover:text-white transition-colors"
          >
            Change Password
          </Link>

          <button
            onClick={handleLogout}
            className="w-full rounded-lg bg-slate-800 hover:bg-red-600 px-3 py-2 text-left text-sm font-medium text-slate-200 hover:text-white transition-colors"
          >
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  );
}
