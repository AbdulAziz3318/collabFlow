import { useEffect, useMemo, useState } from "react";
import {
  BriefcaseBusiness,
  Check,
  ChevronDown,
  Plus,
  Trash2,
} from "lucide-react";
import {
  getDomains,
  getSkills,
  getMySkills,
  selectCatalogueSkill,
  removeCatalogueSkill,
  submitSkillRequest,
  getMySkillRequests,
} from "../../services/catalogService";

const statusLabel = (status) => {
  const labels = {
    pending_ai_validation: "Validating",
    pending_admin_review: "Pending review",
    approved: "Approved",
    rejected: "Rejected",
    duplicate: "Already in catalogue",
  };
  return labels[status] || status || "Unknown";
};

const selectionSkillId = (selection) => {
  const skill = selection?.skillId;
  if (skill && typeof skill === "object") {
    return skill.id || skill._id || "";
  }
  return skill || "";
};

const selectionSkillName = (selection) => {
  const skill = selection?.skillId;
  if (skill && typeof skill === "object") {
    return skill.name || "Unnamed skill";
  }
  return "Catalogue skill";
};

export default function ManualSkillsManager() {
  const [domains, setDomains] = useState([]);
  const [selectedDomainId, setSelectedDomainId] = useState("");
  const [skills, setSkills] = useState([]);
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [skillsLoading, setSkillsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [proficiency, setProficiency] = useState("beginner");
  const [experienceYears, setExperienceYears] = useState("0");
  const [customName, setCustomName] = useState("");
  const [customDescription, setCustomDescription] = useState("");

  const selectedSkillIds = useMemo(
    () => new Set(selectedSkills.map(selectionSkillId).filter(Boolean)),
    [selectedSkills]
  );

  const loadSelectionsAndRequests = async () => {
    const [selectionsResponse, requestsResponse] =
      await Promise.all([
        getMySkills(),
        getMySkillRequests(),
      ]);
    setSelectedSkills(
      Array.isArray(selectionsResponse.data)
        ? selectionsResponse.data
        : []
    );
    setRequests(
      Array.isArray(requestsResponse.data)
        ? requestsResponse.data
        : []
    );
  };

  useEffect(() => {
    let active = true;

    const loadInitialData = async () => {
      try {
        setLoading(true);
        setError("");
        const domainsResponse = await getDomains();
        if (!active) return;
        const domainList =
          Array.isArray(domainsResponse.data)
            ? domainsResponse.data
            : [];
        setDomains(domainList);
        if (domainList.length) {
          setSelectedDomainId(domainList[0].id || domainList[0]._id || "");
        }
        await loadSelectionsAndRequests();
      } catch (loadError) {
        if (active) {
          setError(
            loadError.response?.data?.message ||
              "Unable to load manual skills."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadInitialData();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedDomainId) {
      return;
    }

    let active = true;
    const loadSkills = async () => {
      try {
        setSkillsLoading(true);
        setError("");
        const response = await getSkills(selectedDomainId);
        if (active) {
          setSkills(
            Array.isArray(response.data)
              ? response.data
              : []
          );
        }
      } catch (loadError) {
        if (active) {
          setError(
            loadError.response?.data?.message ||
              "Unable to load catalogue skills."
          );
        }
      } finally {
        if (active) setSkillsLoading(false);
      }
    };

    loadSkills();
    return () => {
      active = false;
    };
  }, [selectedDomainId]);

  const handleSelect = async (skill) => {
    const skillId = skill.id || skill._id;
    if (!skillId || selectedSkillIds.has(skillId)) return;

    try {
      setActionLoading(skillId);
      setError("");
      setMessage("");
      await selectCatalogueSkill(skillId, {
        declaredProficiency: proficiency,
        declaredExperienceYears: Number(experienceYears) || 0,
        selectedDomains: [selectedDomainId],
      });
      await loadSelectionsAndRequests();
      setMessage(`${skill.name} added to your manual skills.`);
    } catch (selectError) {
      setError(
        selectError.response?.data?.message ||
          "Unable to select this skill."
      );
    } finally {
      setActionLoading("");
    }
  };

  const handleRemove = async (selection) => {
    const selectionId = selection.id || selection._id;
    if (!selectionId) return;

    try {
      setActionLoading(selectionId);
      setError("");
      setMessage("");
      await removeCatalogueSkill(selectionId);
      await loadSelectionsAndRequests();
      setMessage("Manual skill removed.");
    } catch (removeError) {
      setError(
        removeError.response?.data?.message ||
          "Unable to remove this skill."
      );
    } finally {
      setActionLoading("");
    }
  };

  const handleCustomSubmit = async (event) => {
    event.preventDefault();
    if (!customName.trim()) {
      setError("Enter a custom skill name.");
      return;
    }
    if (!selectedDomainId) {
      setError("Select a domain before submitting a custom skill.");
      return;
    }

    try {
      setActionLoading("custom");
      setError("");
      setMessage("");
      await submitSkillRequest({
        requestedSkillName: customName.trim(),
        description: customDescription.trim(),
        proposedDomains: [selectedDomainId],
      });
      await loadSelectionsAndRequests();
      setCustomName("");
      setCustomDescription("");
      setMessage("Custom skill submitted for validation.");
    } catch (submitError) {
      setError(
        submitError.response?.data?.message ||
          "Unable to submit the custom skill."
      );
    } finally {
      setActionLoading("");
    }
  };

  return (
    <section className="profile-card manual-skills-card">
      <div className="manual-skills-heading">
        <div className="section-title">
          <span>MANUAL SKILLS</span>
          <h2>Catalogue Skills</h2>
          <p>
            Select skills you know. These selections are separate from
            resume-extracted skills and remain unverified until evidence
            is available.
          </p>
        </div>
        <BriefcaseBusiness size={22} aria-hidden="true" />
      </div>

      {error && (
        <div className="resume-error" role="alert">
          {error}
        </div>
      )}
      {message && (
        <div className="resume-success" role="status">
          {message}
        </div>
      )}

      {loading ? (
        <div className="manual-skills-loading" role="status" aria-label="Loading manual skills">
          <div className="manual-skills-loading-toolbar">
            <span />
            <span />
            <span />
          </div>
          <div className="manual-skills-loading-grid">
            <div>
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
            <aside>
              <span />
              <span />
              <span />
            </aside>
          </div>
        </div>
      ) : (
        <>
          <div className="manual-skills-toolbar">
            <label>
              <span>Development domain</span>
              <div className="manual-select-wrap">
                <select
                  value={selectedDomainId}
                  onChange={(event) =>
                    setSelectedDomainId(event.target.value)
                  }
                >
                  {domains.map((domain) => {
                    const id = domain.id || domain._id;
                    return (
                      <option value={id} key={id}>
                        {domain.name}
                      </option>
                    );
                  })}
                </select>
                <ChevronDown size={15} aria-hidden="true" />
              </div>
            </label>

            <label>
              <span>Declared proficiency</span>
              <div className="manual-select-wrap">
                <select
                  value={proficiency}
                  onChange={(event) =>
                    setProficiency(event.target.value)
                  }
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                  <option value="expert">Expert</option>
                </select>
                <ChevronDown size={15} aria-hidden="true" />
              </div>
            </label>

            <label>
              <span>Experience (years)</span>
              <input
                type="number"
                min="0"
                max="100"
                value={experienceYears}
                onChange={(event) =>
                  setExperienceYears(event.target.value)
                }
              />
            </label>
          </div>

          <div className="manual-skills-content">
            <div className="catalogue-skills-panel">
              <h3>Available Skills</h3>
              {skillsLoading ? (
                <div className="empty-skills">Loading skills...</div>
              ) : skills.length ? (
                <div className="catalogue-skills-grid">
                  {skills.map((skill) => {
                    const skillId = skill.id || skill._id;
                    const isSelected =
                      selectedSkillIds.has(skillId);
                    return (
                      <button
                        type="button"
                        className={`catalogue-skill-option ${
                          isSelected ? "is-selected" : ""
                        }`}
                        key={skillId}
                        disabled={
                          isSelected ||
                          actionLoading === skillId
                        }
                        onClick={() => handleSelect(skill)}
                      >
                        <span>{skill.name}</span>
                        {isSelected ? (
                          <Check size={15} aria-hidden="true" />
                        ) : (
                          <Plus size={15} aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="empty-skills">
                  No active catalogue skills in this domain.
                </div>
              )}
            </div>

            <aside className="selected-skills-panel">
              <h3>My Selected Skills</h3>
              {selectedSkills.length ? (
                <div className="selected-skills-list">
                  {selectedSkills.map((selection) => {
                    const selectionId =
                      selection.id || selection._id;
                    return (
                      <article
                        className="selected-skill-row"
                        key={selectionId}
                      >
                        <div>
                          <strong>
                            {selectionSkillName(selection)}
                          </strong>
                          <span>
                            {selection.declaredProficiency || "beginner"}
                            {" · "}
                            {Number(selection.declaredExperienceYears) || 0}y
                            {" · "}
                            {selection.verificationStatus || "self_declared"}
                          </span>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${selectionSkillName(selection)}`}
                          disabled={actionLoading === selectionId}
                          onClick={() =>
                            handleRemove(selection)
                          }
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="empty-skills">
                  No manual skills selected yet.
                </div>
              )}
            </aside>
          </div>

          <div className="custom-skill-section">
            <div>
              <h3>Submit a Custom Skill</h3>
              <p>
                Submit a skill not found in the catalogue. It will enter
                the existing AI validation and administrator review workflow.
              </p>
            </div>
            <form
              className="custom-skill-form"
              onSubmit={handleCustomSubmit}
            >
              <input
                type="text"
                value={customName}
                maxLength={160}
                onChange={(event) =>
                  setCustomName(event.target.value)
                }
                placeholder="Skill name"
              />
              <input
                type="text"
                value={customDescription}
                maxLength={2000}
                onChange={(event) =>
                  setCustomDescription(event.target.value)
                }
                placeholder="Short description"
              />
              <button
                type="submit"
                disabled={actionLoading === "custom"}
              >
                {actionLoading === "custom"
                  ? "Submitting..."
                  : "Submit for Review"}
              </button>
            </form>
          </div>

          {requests.length > 0 && (
            <div className="skill-request-statuses">
              <h3>Custom Skill Requests</h3>
              <div className="skill-request-list">
                {requests.map((request) => (
                  <article key={request.id || request._id}>
                    <div>
                      <strong>{request.requestedSkillName}</strong>
                      <span>
                        {statusLabel(request.status)}
                      </span>
                    </div>
                    {request.reviewComment && (
                      <p>{request.reviewComment}</p>
                    )}
                  </article>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
