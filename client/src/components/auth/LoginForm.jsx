import { Link } from "react-router-dom";

export default function LoginForm({
  values,
  errors,
  message,
  loading,
  showPassword,
  onChange,
  onFocus,
  onBlur,
  onTogglePassword,
  onRememberChange,
  onForgotPassword,
  onSubmit,
}) {
  return (
    <form className="cf-auth-form" onSubmit={onSubmit} noValidate>
      <div className="cf-auth-field">
        <label htmlFor="login-identity">Email or User ID</label>
        <input
          id="login-identity"
          name="identifier"
          type="text"
          autoComplete="username"
          placeholder="you@company.com or CF-001"
          value={values.identifier}
          onChange={onChange}
          onFocus={() => onFocus("identifier")}
          onBlur={onBlur}
          aria-invalid={Boolean(errors.identifier)}
          aria-describedby={errors.identifier ? "login-identity-error" : undefined}
        />
        {errors.identifier && (
          <span className="cf-field-error" id="login-identity-error" role="alert">
            {errors.identifier}
          </span>
        )}
      </div>

      <div className="cf-auth-field">
        <div className="cf-label-row">
          <label htmlFor="login-password">Password</label>
          <button type="button" className="cf-text-button" onClick={onForgotPassword}>
            Forgot password?
          </button>
        </div>
        <div className="cf-password-input">
          <input
            id="login-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter your password"
            value={values.password}
            onChange={onChange}
            onFocus={() => onFocus("password")}
            onBlur={onBlur}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? "login-password-error" : undefined}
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
          <span className="cf-field-error" id="login-password-error" role="alert">
            {errors.password}
          </span>
        )}
      </div>

      <div className="cf-form-options">
        <label className="cf-checkbox">
          <input
            type="checkbox"
            checked={values.remember}
            onChange={onRememberChange}
          />
          <span className="cf-checkmark" aria-hidden="true" />
          <span>Remember me</span>
        </label>
      </div>

      {message && (
        <p className="cf-form-message" role="alert">{message}</p>
      )}

      <button className="cf-submit-button" type="submit" disabled={loading}>
        {loading ? (
          <>
            <span className="cf-spinner" aria-hidden="true" />
            Signing in…
          </>
        ) : (
          <>
            Sign in to your workspace
            <span aria-hidden="true">→</span>
          </>
        )}
      </button>

      <p className="cf-switch-copy">
        New to Collab Flow? <Link to="/register">Create an account</Link>
      </p>
    </form>
  );
}
