const mongoose = require("mongoose");

const toId = (value) =>
  value && typeof value.toString === "function" ? value.toString() : "";

const reconcileProjectRoleMetadata = async (
  project,
  existingUserIds = null
) => {
  if (existingUserIds instanceof Set) {
    const missingReferences = [];
    const validateReference = (value, referenceType) => {
      const id = toId(value);
      if (!id) return;
      if (!mongoose.isValidObjectId(id)) {
        missingReferences.push({
          projectId: toId(project._id),
          referenceType,
          referenceId: id,
          reason: "malformed",
        });
        return;
      }
      if (!existingUserIds.has(id)) {
        missingReferences.push({
          projectId: toId(project._id),
          referenceType,
          referenceId: id,
          reason: "missing",
        });
      }
    };

    for (const memberId of project.members || []) {
      validateReference(memberId, "member");
    }
    validateReference(project.manager, "manager");
    validateReference(project.primaryLeader, "primary_leader");
    validateReference(project.created_by, "creator");
    for (const entry of project.teamRoles || []) {
      validateReference(entry.userId, "team_role");
    }

    if (missingReferences.length) {
      return {
        reconciled: false,
        changed: false,
        unsafeReason: "missing_user_references",
        missingReferences,
        project,
      };
    }
  }
  const members = [];
  const memberSet = new Set();
  for (const memberId of project.members || []) {
    const id = toId(memberId);
    if (mongoose.isValidObjectId(id) && !memberSet.has(id)) {
      members.push(id);
      memberSet.add(id);
    }
  }

  const createdBy = toId(project.created_by);
  let primaryLeader = toId(project.primaryLeader);
  if (!primaryLeader) {
    const rolePrimaryLeaders = (project.teamRoles || [])
      .filter((entry) => entry.role === "primary_leader")
      .map((entry) => toId(entry.userId))
      .filter(Boolean);
    const uniquePrimaryLeaders = [...new Set(rolePrimaryLeaders)];
    if (uniquePrimaryLeaders.length === 1) {
      primaryLeader = uniquePrimaryLeaders[0];
    }
  }

  if (primaryLeader && !mongoose.isValidObjectId(primaryLeader)) {
    primaryLeader = "";
  }

  const explicitPrimaryIds = [
    ...new Set(
      (project.teamRoles || [])
        .filter((entry) => entry.role === "primary_leader")
        .map((entry) => toId(entry.userId))
        .filter(Boolean)
    ),
  ];
  if (explicitPrimaryIds.length > 1) {
    return {
      reconciled: false,
      changed: false,
      unsafeReason: "conflicting_primary_leaders",
      project,
    };
  }

  if (!primaryLeader) {
    if (mongoose.isValidObjectId(createdBy) && createdBy) {
      primaryLeader = createdBy;
      if (!memberSet.has(createdBy)) {
        members.push(createdBy);
        memberSet.add(createdBy);
      }
    } else {
      return {
        reconciled: false,
        changed: false,
        unsafeReason: "missing_valid_primary_leader",
        project,
      };
    }
  }

  if (!memberSet.has(primaryLeader)) {
    members.push(primaryLeader);
    memberSet.add(primaryLeader);
  }

  const existingRoles = new Map();
  for (const entry of project.teamRoles || []) {
    const userId = toId(entry?.userId);
    if (!mongoose.isValidObjectId(userId)) continue;
    if (!memberSet.has(userId) && userId !== primaryLeader) continue;
    if (entry.role === "primary_leader" && userId !== primaryLeader) continue;
    if (!["primary_leader", "team_leader", "member"].includes(entry.role)) continue;
    if (!existingRoles.has(userId)) existingRoles.set(userId, entry.role);
  }

  existingRoles.set(primaryLeader, "primary_leader");

  const manager = toId(project.manager);
  if (manager &&
      mongoose.isValidObjectId(manager) &&
      !existingRoles.has(manager)) {
    existingRoles.set(manager, "team_leader");
  }

  const teamRoles = [];
  teamRoles.push({ userId: primaryLeader, role: "primary_leader" });
  for (const [userId, role] of existingRoles) {
    if (userId === primaryLeader) continue;
    teamRoles.push({ userId, role });
  }

  const beforeMembers = (project.members || []).map(toId).join(",");
  const beforeRoles = (project.teamRoles || []).map(
    (entry) => `${toId(entry.userId)}:${entry.role}`
  ).join(",");

  project.members = members;
  project.primaryLeader = primaryLeader;
  project.teamRoles = teamRoles;

  const afterRoles = teamRoles.map(
    (entry) => `${entry.userId}:${entry.role}`
  ).join(",");
  const changed =
    beforeMembers !== members.join(",") ||
    beforeRoles !== afterRoles;

  return {
    reconciled: true,
    changed,
    unsafeReason: "",
    project,
  };
};

module.exports = { reconcileProjectRoleMetadata };
