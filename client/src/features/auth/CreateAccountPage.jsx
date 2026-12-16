import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { getApiErrorMessage, registerRequest } from "../../api/auth.api";
import { useAuthStore } from "../../store/authStore";
import { AuthLayout } from "./AuthLayout";

function getPasswordStrength(value) {
  if (!value) return null;
  if (value.length < 10) {
    return { label: "Too short", tone: "text-dan" };
  }
  const hasMixed =
    /[a-z]/.test(value) && /[A-Z]/.test(value) && /[\d\W]/.test(value);
  if (value.length >= 14 || hasMixed) {
    return { label: "Strong", tone: "text-acc" };
  }
  return { label: "Good", tone: "text-soon" };
}

export function CreateAccountPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const inviteToken = searchParams.get("invite") || "";
  const invitedEmail = searchParams.get("email") || "";
  const setSession = useAuthStore((s) => s.setSession);

  const [name, setName] = useState("");
  const [email, setEmail] = useState(invitedEmail);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const strength = getPasswordStrength(password);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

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
      const data = await registerRequest({
        name,
        email,
        password,
        ...(inviteToken ? { inviteToken } : {}),
      });
      setSession(data);
      navigate("/", { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not create your account."));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Join your team and see every board change as it happens."
    >
      {inviteToken && (
        <div className="mb-4 rounded-ctl border border-acc/30 bg-acc-soft px-3.5 py-2.5 text-[13px] text-acc">
          Create your account to accept your workspace invitation.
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
            htmlFor="register-name"
            className="block text-[12.5px] font-semibold text-muted mb-1.5"
          >
            Name
          </label>
          <input
            id="register-name"
            type="text"
            required
            minLength={2}
            maxLength={80}
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            className="w-full h-[40px] rounded-card border border-line bg-card px-3.5 text-[14px] text-ink placeholder:text-muted/60 focus:border-acc focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="register-email"
            className="block text-[12.5px] font-semibold text-muted mb-1.5"
          >
            Email
          </label>
          <input
            id="register-email"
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
              htmlFor="register-password"
              className="text-[12.5px] font-semibold text-muted"
            >
              Password
            </label>
            {strength && (
              <span className={`text-[12px] font-medium ${strength.tone}`}>
                {strength.label}
              </span>
            )}
          </div>
          <div className="relative">
            <input
              id="register-password"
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
            htmlFor="register-confirm-password"
            className="block text-[12.5px] font-semibold text-muted mb-1.5"
          >
            Confirm password
          </label>
          <div className="relative">
            <input
              id="register-confirm-password"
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
                showConfirmPassword ? "Hide confirm password" : "Show confirm password"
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
          {isSubmitting ? "Creating account" : "Create account"}
        </button>
      </form>

      <p className="mt-5 text-[13.5px] text-muted">
        Already have an account?{" "}
        <Link to="/login" className="font-medium text-acc hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}