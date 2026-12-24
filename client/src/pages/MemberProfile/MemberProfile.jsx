import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { FaArrowLeft, FaBriefcase, FaEnvelope, FaLayerGroup } from "react-icons/fa6";
import MemberIdBadge from "../../components/MemberIdBadge/MemberIdBadge";
import { getTeam } from "../../services/teamService";
import "./MemberProfile.css";

const MemberProfile = () => {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [member, setMember] = useState(location.state?.member || null);
  const [loading, setLoading] = useState(!location.state?.member);
  const [error, setError] = useState("");

  useEffect(() => {
    if (location.state?.member) return;

    let active = true;
    getTeam()
      .then((response) => {
        if (!active) return;
        const found = (Array.isArray(response.data) ? response.data : [])
          .find((item) => String(item.id) === String(id));
        if (!found) {
          setError("This team member could not be found.");
        } else {
          setMember(found);
        }
      })
      .catch((requestError) => {
        if (!active) return;
        setError(
          requestError.response?.data?.message ||
          "Unable to load this team member."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, location.state]);

  if (loading) {
    return <div className="member-profile-page member-profile-state">Loading profile...</div>;
  }

  if (error || !member) {
    return (
      <div className="member-profile-page member-profile-state">
        <strong>{error || "Profile unavailable"}</strong>
        <button type="button" onClick={() => navigate("/team")}>Back to Team</button>
      </div>
    );
  }

  const name = member.full_name || member.name || "Team Member";
  const skills = Array.isArray(member.skills)
    ? member.skills
    : typeof member.skills === "string"
      ? member.skills.split(",").map((skill) => skill.trim()).filter(Boolean)
      : [];

  return (
    <div className="member-profile-page">
      <button type="button" className="member-profile-back" onClick={() => navigate("/team")}>
        <FaArrowLeft />
        Back to Team
      </button>

      <div className="member-profile-card">
        <div className="member-profile-header">
          <div className="member-profile-avatar">{name.charAt(0).toUpperCase()}</div>
          <div className="member-profile-heading">
            <span>TEAM MEMBER</span>
            <h1>{name}</h1>
            <p>{member.specialization || "General"}</p>
            <MemberIdBadge memberId={member.memberId} label="Member Identification" />
          </div>
        </div>

        <div className="member-profile-details">
          <div>
            <FaEnvelope />
            <span>Email</span>
            <strong>{member.email || "Not available"}</strong>
          </div>
          <div>
            <FaBriefcase />
            <span>Experience</span>
            <strong>{member.experience_years || 0} yrs</strong>
          </div>
          <div>
            <FaLayerGroup />
            <span>Active Tasks</span>
            <strong>{Number(member.active_tasks) || 0}</strong>
          </div>
        </div>

        <section className="member-profile-skills">
          <h2>Skills</h2>
          {skills.length ? (
            <div>
              {skills.map((skill) => <span key={skill}>{skill}</span>)}
            </div>
          ) : (
            <p>No skills added</p>
          )}
        </section>
      </div>
    </div>
  );
};

export default MemberProfile;
