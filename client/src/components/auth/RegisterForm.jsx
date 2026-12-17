import { Link } from "react-router-dom";
import MemberIdBadge from "../MemberIdBadge/MemberIdBadge";

export default function RegisterForm({
  values,
  errors,
  message,
  loading,
  showPassword,
  memberId,
  onChange,
  onFocus,
  onBlur,
  onTogglePassword,
  onSubmit,
}) {
  if (memberId) {
    return (
      <div className="cf-register-success" role="status">
        <span className="cf-success-icon" aria-hidden="true">✓</span>
        <h2>You’re in, {values.full_name.split(" ")[0]}!</h2>
        <p>Your account is ready. Your Member ID helps teammates identify you in CollabFlow.</p>
        <div className="cf-user-id-card">
          <MemberIdBadge
            memberId={memberId}
            label="Your Member ID"
          />
        </div>
        <Link className="cf-submit-button cf-success-link" to="/login">
          Continue to sign in <span aria-hidden="true">→</span>
        </Link>
      </div>
    );
  }

  return (
    <form className="cf-auth-form" onSubmit={onSubmit} noValidate>
      <div className="cf-auth-field">
        <label htmlFor="register-name">Full name</label>
        <input
          id="register-name"
          name="full_name"
          type="text"
          autoComplete="name"
          placeholder="Your name"
          value={values.full_name}
          onChange={onChange}
          onFocus={() => onFocus("identifier")}
          onBlur={onBlur}
          aria-invalid={Boolean(errors.full_name)}
          aria-describedby={errors.full_name ? "register-name-error" : undefined}
        />
        {errors.full_name && (
          <span className="cf-field-error" id="register-name-error" role="alert">
            {errors.full_name}
          </span>
        )}
      </div>

      <div className="cf-auth-field">
        <label htmlFor="register-email">Work email</label>
        <input
          id="register-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          value={values.email}
          onChange={onChange}
          onFocus={() => onFocus("identifier")}
          onBlur={onBlur}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "register-email-error" : undefined}
        />
        {errors.email && (
          <span className="cf-field-error" id="register-email-error" role="alert">
            {errors.email}
          </span>
        )}
      </div>

      <div className="cf-auth-field">
        <label htmlFor="register-password">Password</label>
        <div className="cf-password-input">
          <input
            id="register-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="At least 6 characters"
            value={values.password}
            onChange={onChange}
            onFocus={() => onFocus("password")}
            onBlur={onBlur}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? "register-password-error" : undefined}
          />
          <button
            type="button"
            className="cf-password-toggle"
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            data-password-toggle="true"
            onClick={onTogglePassword}
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
        {errors.password && (
          <span className="cf-field-error" id="register-password-error" role="alert">
            {errors.password}
          </span>
        )}
      </div>

      <div className="cf-auth-field">
        <label htmlFor="register-confirm">Confirm password</label>
        <input
          id="register-confirm"
          name="confirmPassword"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          placeholder="Enter your password again"
          value={values.confirmPassword}
          onChange={onChange}
          onFocus={() => onFocus("password")}
          onBlur={onBlur}
          aria-invalid={Boolean(errors.confirmPassword)}
          aria-describedby={errors.confirmPassword ? "register-confirm-error" : undefined}
        />
        {errors.confirmPassword && (
          <span className="cf-field-error" id="register-confirm-error" role="alert">
            {errors.confirmPassword}
          </span>
        )}
      </div>

      {message && <p className="cf-form-message" role="alert">{message}</p>}

      <button className="cf-submit-button" type="submit" disabled={loading}>
        {loading ? (
          <>
            <span className="cf-spinner" aria-hidden="true" />
            Creating your account…
          </>
        ) : (
          <>
            Create your free account
            <span aria-hidden="true">→</span>
          </>
        )}
      </button>

      <p className="cf-switch-copy">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
      <p className="cf-terms-copy">By continuing, you agree to work better together.</p>
    </form>
  );
}
