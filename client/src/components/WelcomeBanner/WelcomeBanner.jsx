import "./WelcomeBanner.css";

const WelcomeBanner = () => {
  return (
    <div className="welcome-banner">
      <div className="banner-content">
        <h1>Welcome Back 👋</h1>

        <p>
          Manage your projects, track progress, collaborate with your team,
          and boost productivity—all in one place.
        </p>

        <button className="create-btn">
          + Create Project
        </button>
      </div>

      <div className="banner-image">
        <svg
          className="banner-illustration"
          viewBox="0 0 320 180"
          role="img"
          aria-label="Collaborative team illustration"
        >
          <rect
            x="24"
            y="18"
            width="272"
            height="144"
            rx="18"
            fill="rgba(255,255,255,0.16)"
          />
          <rect
            x="54"
            y="42"
            width="212"
            height="96"
            rx="10"
            fill="#fff"
          />
          <path
            d="M75 66h92M75 82h62M75 98h78"
            stroke="#7C3AED"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <circle cx="211" cy="73" r="13" fill="#F59E0B" />
          <circle cx="231" cy="107" r="13" fill="#34D399" />
          <circle cx="198" cy="117" r="10" fill="#60A5FA" />
          <path
            d="M191 91c0-7 5-12 12-12s12 5 12 12v8h-24zM219 124c0-7 5-12 12-12s12 5 12 12v8h-24zM188 132c0-6 4-10 10-10s10 4 10 10v6h-20z"
            fill="#5B5FEF"
          />
        </svg>
      </div>
    </div>
  );
};

export default WelcomeBanner;