import MemberIdBadge from "../../MemberIdBadge/MemberIdBadge";
import WorkspaceEyes from "./WorkspaceEyes";
import "./WelcomeBanner.css";

const WelcomeBanner = ({ user }) => {
  const firstName =
    user?.full_name
      ?.split(" ")[0] ||
    "there";

  return (
    <div className="welcome-banner">
      <div>
        <span className="welcome-badge">
          COLLABFLOW AI WORKSPACE
        </span>

        <h1>
          Welcome back, {firstName}
        </h1>

        <MemberIdBadge
          memberId={user?.memberId}
          className="welcome-member-id"
        />

        <p>
          Manage projects, monitor
          workload, assign tasks and
          collaborate from one intelligent
          workspace.
        </p>
      </div>

      <div className="welcome-ai-box">
        <WorkspaceEyes />
        <span>AI Workspace</span>

        <strong>
          Smart assignment enabled
        </strong>

        <p>
          Tasks can be matched with team
          members based on skills,
          specialization and workload.
        </p>
      </div>
    </div>
  );
};

export default WelcomeBanner;