import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { getApiErrorMessage, resetPasswordRequest } from "../../api/auth.api";
import { AuthLayout } from "./AuthLayout";

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!token) {
      setError("Reset token is missing from the URL.");
      return;
    }
    if (password.length < 10) {
      setError("Use at least 10 characters for your password.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      await resetPasswordRequest({ token, password });
      navigate("/login", {
        replace: true,
        state: { resetSuccess: true },
      });
    } catch (err) {
      setError(getApiErrorMessage(err, "Reset link is invalid or expired."));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Use at least 10 characters. All previous sessions will be signed out."
    >
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-ctl bg-dan-bg text-dan px-3.5 py-2.5 text-[13px]"
        >
          {error}
        </div>
      )}

      {!token ? (
        <div className="space-y-4">
          <p className="text-[13.5px] text-dan">
            This password reset link is incomplete or invalid.
          </p>
          <Link
            to="/forgot-password"
            className="inline-flex h-[38px] px-4 items-center justify-center rounded-ctl bg-acc text-acc-on text-[14px] font-medium"
          >
            Request a new link
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="reset-password"
              className="block text-[12.5px] font-semibold text-muted mb-1.5"
            >
              New password
            </label>
            <div className="relative">
              <input
                id="reset-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={10}
                maxLength={72}
                autoComplete="new-password"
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
            <p className="mt-1.5 text-[12px] text-muted">
              Minimum 10 characters.
            </p>
          </div>

          <div>
            <label
              htmlFor="reset-confirm-password"
              className="block text-[12.5px] font-semibold text-muted mb-1.5"
            >
              Confirm new password
            </label>
            <div className="relative">
              <input
                id="reset-confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                required
                minLength={10}
                maxLength={72}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full h-[40px] rounded-card border border-line bg-card pl-3.5 pr-10 text-[14px] text-ink focus:border-acc focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={
                  showConfirmPassword
                    ? "Hide confirm password"
                    : "Show confirm password"
                }
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-ink cursor-pointer rounded-chip"
              >
                {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {confirmPassword && confirmPassword !== password && (
              <p className="mt-1.5 text-[12px] text-dan">
                Passwords do not match.
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-[38px] rounded-ctl bg-acc text-acc-on text-[14px] font-medium hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
          >
            {isSubmitting ? "Updating password" : "Update password"}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
