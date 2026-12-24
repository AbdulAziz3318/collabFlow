require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("../config/db");
const User = require("../models/userModel");
const Domain = require("../models/domainModel");
const SkillCatalog = require("../models/skillCatalogModel");
const Resume = require("../models/resumeModel");
const Project = require("../models/projectModel");
const MigrationCheckpoint =
  require("../models/migrationCheckpointModel");
const { reconcileProjectRoleMetadata } =
  require("../services/projectMigrationService");

const preflight = async () => {
  await connectDB();

  const [
    duplicateDomains,
    duplicateSkills,
    duplicatePrimaryResumes,
    legacyAdmins,
    migrationCheckpoints,
  ] = await Promise.all([
    Domain.aggregate([
      { $match: { normalizedName: { $ne: "" } } },
      { $group: { _id: "$normalizedName", count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
    ]),
    SkillCatalog.aggregate([
      { $match: { normalizedName: { $ne: "" } } },
      { $group: { _id: "$normalizedName", count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
    ]),
    Resume.aggregate([
      { $match: { isPrimary: true } },
      { $group: { _id: "$userId", count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
    ]),
    User.find(
      { role: "Admin" },
      "_id memberId email role platformRole"
    ).lean(),
    MigrationCheckpoint.find(
      {},
      "phaseName status details startedAt completedAt"
    ).sort({ updatedAt: -1 }).lean(),
  ]);

  const [allUsers, projects] = await Promise.all([
    User.find({}, "_id").lean(),
    Project.find(
      {},
      "_id created_by manager members primaryLeader teamRoles"
    ).lean(),
  ]);
  const existingUserIds = new Set(
    allUsers.map((user) => String(user._id))
  );

  const projectReconciliation = [];
  for (const project of projects) {
    const roles = project.teamRoles || [];
    const primaryRoles = roles.filter(
      (entry) => entry.role === "primary_leader"
    );
    const primaryId = String(project.primaryLeader || "");
    const members = (project.members || []).map((id) => String(id));
    const uniquePrimaryRoleIds = [
      ...new Set(primaryRoles.map((entry) => String(entry.userId))),
    ];
    const reconciliation = await reconcileProjectRoleMetadata(
      {
        ...project,
        members: [...members],
      },
      existingUserIds
    );

    const invalidRoleReferences = roles.filter((entry) =>
      !mongoose.isValidObjectId(String(entry.userId))
    );

    const item = {
      projectId: String(project._id),
      conflictingPrimaryLeaders:
        uniquePrimaryRoleIds.length > 1 ||
        (primaryRoles.length > 0 && primaryId &&
         uniquePrimaryRoleIds.some((id) => id !== primaryId)),
      primaryMissingFromMembers:
        Boolean(primaryId) && !members.includes(primaryId),
      missingPrimaryLeader:
        !primaryId &&
        !uniquePrimaryRoleIds.length &&
        !mongoose.isValidObjectId(String(project.created_by)),
      invalidTeamRoleReferences: invalidRoleReferences.length,
      missingReferences: reconciliation.missingReferences || [],
      reconciliationStatus: reconciliation.reconciled
        ? "safe_to_reconcile"
        : reconciliation.unsafeReason,
    };

    if (
      item.conflictingPrimaryLeaders ||
      item.primaryMissingFromMembers ||
      item.missingPrimaryLeader ||
      item.invalidTeamRoleReferences > 0 ||
      item.missingReferences.length ||
      item.reconciliationStatus !== "safe_to_reconcile"
    ) {
      projectReconciliation.push(item);
    }
  }

  const allowlist = new Set(
    String(process.env.LEGACY_PLATFORM_ADMIN_ALLOWLIST || "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean)
  );

  const legacyAdminsReviewed = legacyAdmins.filter((user) =>
    allowlist.has(String(user._id)) ||
    allowlist.has(user.email)
  );
  const legacyAdminsNeedingReview = legacyAdmins.filter((user) =>
    !allowlist.has(String(user._id)) &&
    !allowlist.has(user.email)
  );

  const uniqueIndexConflicts =
    duplicateDomains.length +
    duplicateSkills.length +
    duplicatePrimaryResumes.length;

  console.log("Phase 1 migration preflight");
  console.log(`duplicate_domains=${duplicateDomains.length}`);
  console.log(`duplicate_skills=${duplicateSkills.length}`);
  console.log(`duplicate_primary_resumes=${duplicatePrimaryResumes.length}`);
  console.log(`project_role_reconciliation_issues=${projectReconciliation.length}`);
  console.log(`legacy_admin_accounts=${legacyAdmins.length}`);
  console.log(`legacy_admins_explicitly_allowlisted=${legacyAdminsReviewed.length}`);
  console.log(`legacy_admins_requiring_review=${legacyAdminsNeedingReview.length}`);
  console.log(`potential_unique_index_conflicts=${uniqueIndexConflicts}`);
  console.log(`migration_checkpoints=${migrationCheckpoints.length}`);
  for (const checkpoint of migrationCheckpoints) {
    console.log(
      `checkpoint=${String(checkpoint.phaseName)}:${String(checkpoint.status)}`
    );
  }
  console.log(
    `preflight_status=${uniqueIndexConflicts > 0 ||
      projectReconciliation.length > 0 ||
      legacyAdminsNeedingReview.length > 0
      ? "NOT_READY"
      : "READY"}`
  );

  if (uniqueIndexConflicts > 0) {
    console.log("action=Review duplicate normalized names and primary resume grouping before migration.");
  }
  if (projectReconciliation.length > 0) {
    console.log("action=Review project role metadata and unsafe reconciliation records before migration.");
  }
  if (legacyAdminsNeedingReview.length > 0) {
    console.log("action=Explicitly review legacy Admin accounts before assigning platform admin.");
  }
};

preflight()
  .catch((error) => {
    console.error("Phase 1 preflight failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
