import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { getApiErrorMessage, loginRequest } from "../../api/auth.api";
import { useAuthStore } from "../../store/authStore";
import { AuthLayout } from "./AuthLayout";

export function SignInPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const setSession = useAuthStore((s) => s.setSession);
  const sessionExpired = useAuthStore((s) => s.sessionExpired);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const redirectTo = location.state?.from?.pathname || "/";
  const resetSuccess = Boolean(location.state?.resetSuccess);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const data = await loginRequest({ email, password });
      setSession(data);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, "Email or password is not right."));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to see what changed while you were away."
    >
      {resetSuccess && !error && (
        <div
          role="status"
          className="mb-4 rounded-ctl border border-acc/30 bg-acc-soft text-ink px-3.5 py-2.5 text-[13px]"
        >
          Password updated. Sign in with your new password.
        </div>
      )}

      {sessionExpired && !error && (
        <div
          role="status"
          className="mb-4 rounded-ctl bg-soon-bg text-soon px-3.5 py-2.5 text-[13px]"
        >
          Your session ended. Sign in to continue.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-ctl bg-dan-bg text-dan px-3.5 py-2.5 text-[13px]"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="signin-email"
            className="block text-[12.5px] font-semibold text-muted mb-1.5"
          >
            Email
          </label>
          <input
            id="signin-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full h-[40px] rounded-card border border-line bg-card px-3.5 text-[14px] text-ink placeholder:text-muted/60 focus:border-acc focus:outline-none"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="signin-password"
              className="text-[12.5px] font-semibold text-muted"
            >
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-[12.5px] font-medium text-acc hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="signin-password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-[40px] rounded-card border border-line bg-card pl-3.5 pr-10 text-[14px] text-ink focus:border-acc focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-ink cursor-pointer rounded-chip"
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full h-[38px] rounded-ctl bg-acc text-acc-on text-[14px] font-medium hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
        >
          {isSubmitting ? "Signing in" : "Sign in"}
        </button>
      </form>

      <p className="mt-5 text-[13.5px] text-muted">
        New to CollabBoard?{" "}
        <Link to="/register" className="font-medium text-acc hover:underline">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}