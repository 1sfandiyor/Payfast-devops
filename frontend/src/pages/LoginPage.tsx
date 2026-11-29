import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { BarChart3, Boxes, Eye, EyeOff, Lock, ShieldCheck, User, Warehouse } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid username or password.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-slate-100 lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-gradient-to-br from-navy-950 via-navy-900 to-slate-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 shadow-lg shadow-sky-500/20">
            <Boxes className="h-6 w-6 text-white" />
          </div>
          <div>
            <p className="text-lg font-bold tracking-wide">INVENTORY PRO</p>
            <p className="text-xs text-slate-400">Enterprise Warehouse &amp; Sales Suite</p>
          </div>
        </div>

        <div className="space-y-6">
          <div>
            <h2 className="text-3xl font-bold leading-tight tracking-tight">
              Control every product, warehouse, and sale in one place.
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-300">
              Real-time stock tracking, automated purchase intake, atomic sales invoicing, and live
              executive analytics.
            </p>
          </div>

          <div className="grid gap-3 pt-2">
            <div className="flex items-center gap-3 rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
              <Warehouse className="h-5 w-5 text-sky-400" />
              <span className="text-sm text-slate-200">Multi-warehouse balances &amp; instant stock transfers</span>
            </div>
            <div className="flex items-center gap-3 rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
              <BarChart3 className="h-5 w-5 text-emerald-400" />
              <span className="text-sm text-slate-200">Live sales revenue charts &amp; low-stock alerts</span>
            </div>
            <div className="flex items-center gap-3 rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
              <ShieldCheck className="h-5 w-5 text-amber-400" />
              <span className="text-sm text-slate-200">Role-based access for Admin, Manager &amp; Staff</span>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500">Inventory Pro · DevOps Production Architecture</p>
      </div>

      <div className="flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-200/60">
          <div className="mb-7 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-sky-400">
              <Boxes className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">Inventory Pro</h1>
              <p className="text-xs text-slate-500">Inventory &amp; Sales Management</p>
            </div>
          </div>

          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Welcome back</h1>
            <p className="mt-1 text-sm text-slate-500">Sign in to open your operations workspace.</p>
          </div>

          {error && (
            <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="username" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Username
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="username"
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your username"
                  className="input-field pl-10"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="input-field pl-10 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-2.5 rounded p-0.5 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? "Hide secret" : "Reveal secret"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
              {submitting ? "Signing in..." : "Sign in"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
