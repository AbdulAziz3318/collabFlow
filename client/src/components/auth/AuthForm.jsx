import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { authApi } from "../../api/authApi";
import useStage from "../../context/useStage";
import LoginForm from "./LoginForm";
import RegisterForm from "./RegisterForm";

const initialValues = {
  identifier: "",
  full_name: "",
  email: "",
  password: "",
  confirmPassword: "",
  remember: true,
};

function getErrorMessage(error) {
  return error?.response?.data?.message || error?.message || "Something went wrong. Please try again.";
}

export default function AuthForm({ mode }) {
  const navigate = useNavigate();
  const {
    setFocusedField,
    setShowPassword,
    setAuthStatus,
  } = useStage();
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPasswordValue, setShowPasswordValue] = useState(false);
  const [memberId, setMemberId] = useState("");

  const onChange = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: "" }));
    setMessage("");
  };

  const onBlur = (event) => {
    if (event.relatedTarget?.dataset.passwordToggle !== "true") {
      setFocusedField(null);
    }
  };

  const togglePassword = () => {
    const nextValue = !showPasswordValue;
    setShowPasswordValue(nextValue);
    setShowPassword(nextValue);
  };

  const validateLogin = () => {
    const nextErrors = {};
    const identifier = values.identifier.trim();
    if (!identifier) {
      nextErrors.identifier = "Enter your email or Member ID.";
    } else if (!identifier.includes("@") && !/^CF-\d{3,}$/i.test(identifier)) {
      nextErrors.identifier = "Enter a valid email address or Member ID (for example, CF-001).";
    } else if (identifier.includes("@") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)) {
      nextErrors.identifier = "Enter a valid email address.";
    }
    if (!values.password) nextErrors.password = "Enter your password.";
    return nextErrors;
  };

  const validateRegister = () => {
    const nextErrors = {};
    if (!values.full_name.trim()) nextErrors.full_name = "Enter your full name.";
    if (!values.email.trim()) {
      nextErrors.email = "Enter your email address.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (values.password.length < 6) {
      nextErrors.password = "Use at least 6 characters for your password.";
    }
    if (!values.confirmPassword) {
      nextErrors.confirmPassword = "Confirm your password.";
    } else if (values.confirmPassword !== values.password) {
      nextErrors.confirmPassword = "Those passwords don’t match.";
    }
    return nextErrors;
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;
    setMessage("");
    setAuthStatus("idle");
    const nextErrors = mode === "login" ? validateLogin() : validateRegister();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setLoading(true);
    try {
      if (mode === "login") {
        const result = await authApi.login({
          identifier: values.identifier.trim(),
          password: values.password,
        });
        if (!result?.token || !result?.user) {
          throw new Error("The server response did not include a valid login session.");
        }

        localStorage.removeItem("token");
        sessionStorage.removeItem("token");
        localStorage.removeItem("user");
        sessionStorage.removeItem("user");
        const storage = values.remember ? localStorage : sessionStorage;
        storage.setItem("token", result.token);
        storage.setItem("user", JSON.stringify(result.user));
        setAuthStatus("success");
        window.setTimeout(() => navigate("/", { replace: true }), 380);
      } else {
        const result = await authApi.register({
          full_name: values.full_name.trim(),
          email: values.email.trim(),
          password: values.password,
        });
        const id = result?.user?.memberId;
        if (!id) {
          throw new Error("Account created, but the server did not return a Member ID.");
        }
        setMemberId(String(id));
        setAuthStatus("success");
      }
    } catch (error) {
      setMessage(getErrorMessage(error));
      setAuthStatus("error");
    } finally {
      setLoading(false);
    }
  };

  const onForgotPassword = () => {
    setMessage("Forgot password? Ask your workspace admin to reset your access.");
  };

  return (
    <div className="cf-auth-content">
      <div className="cf-auth-heading">
        <span className="cf-eyebrow">
          {mode === "login" ? "YOUR TEAM’S SPACE" : "LET’S BUILD SOMETHING"}
        </span>
        <h1>{mode === "login" ? "Welcome back" : "Make room for good work."}</h1>
        <p>
          {mode === "login"
            ? "Pick up right where your team left off."
            : "Bring your team, tasks, and ideas into one place."}
        </p>
      </div>

      {mode === "login" ? (
        <LoginForm
          values={values}
          errors={errors}
          message={message}
          loading={loading}
          showPassword={showPasswordValue}
          onChange={onChange}
          onFocus={setFocusedField}
          onBlur={onBlur}
          onTogglePassword={togglePassword}
          onRememberChange={(event) => setValues((current) => ({
            ...current,
            remember: event.target.checked,
          }))}
          onForgotPassword={onForgotPassword}
          onSubmit={onSubmit}
        />
      ) : (
        <RegisterForm
          values={values}
          errors={errors}
          message={message}
          loading={loading}
          showPassword={showPasswordValue}
          memberId={memberId}
          onChange={onChange}
          onFocus={setFocusedField}
          onBlur={onBlur}
          onTogglePassword={togglePassword}
          onSubmit={onSubmit}
        />
      )}
    </div>
  );
}
