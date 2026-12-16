import { useState } from "react";
import { Link } from "react-router-dom";
import { forgotPasswordRequest, getApiErrorMessage } from "../../api/auth.api";
import { AuthLayout } from "./AuthLayout";

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      await forgotPasswordRequest(email.trim());
      setSent(true);
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not send reset link."));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Reset password"
      subtitle="Enter your email and we will send a single-use reset link."
    >
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-ctl bg-dan-bg text-dan px-3.5 py-2.5 text-[13px]"
        >
          {error}
        </div>
      )}

      {sent ? (
        <div className="space-y-4">
          <div className="rounded-ctl border border-acc/30 bg-acc-soft px-4 py-3 text-[13.5px] text-ink leading-relaxed">
            If an account exists for <strong>{email.trim()}</strong>, we sent a
            reset link that expires in 30 minutes.
          </div>
          <Link
            to="/login"
            className="inline-flex h-[38px] px-4 items-center justify-center rounded-ctl bg-acc text-acc-on text-[14px] font-medium hover:opacity-95"
          >
            Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="forgot-email"
              className="block text-[12.5px] font-semibold text-muted mb-1.5"
            >
              Email
            </label>
            <input
              id="forgot-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full h-[40px] rounded-card border border-line bg-card px-3.5 text-[14px] text-ink placeholder:text-muted/60 focus:border-acc focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-[38px] rounded-ctl bg-acc text-acc-on text-[14px] font-medium hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
          >
            {isSubmitting ? "Sending link" : "Send reset link"}
          </button>
        </form>
      )}

      <p className="mt-5 text-[13.5px] text-muted">
        Remembered your password?{" "}
        <Link to="/login" className="font-medium text-acc hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
