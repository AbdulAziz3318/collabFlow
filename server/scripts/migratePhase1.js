require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("../config/db");
const User = require("../models/userModel");
const Project = require("../models/projectModel");
const Resume = require("../models/resumeModel");
const MigrationCheckpoint =
  require("../models/migrationCheckpointModel");
const { reconcileProjectRoleMetadata } =
  require("../services/projectMigrationService");

const phaseReport = {
  platformRoles: "not_started",
  resumes: "not_started",
  projects: "not_started",
  completed: [],
  failed: [],
  unsafeProjects: [],
};

const markCheckpoint = async (phaseName, status, details = {}) => {
  return MigrationCheckpoint.findOneAndUpdate(
    { _id: phaseName, phaseName },
    {
      $set: {
        status,
        details,
        ...(status === "running"
          ? { startedAt: new Date(), completedAt: null }
          : { completedAt: new Date() }),
      },
      $setOnInsert: { _id: phaseName, phaseName },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
};

const executeTransactionMigration = async ({
  startSession,
  migratePlatformRolesAndResumes,
  migrateProjects,
  markCheckpointFn = markCheckpoint,
}) => {
  let session;
  let transactionCommitted = false;

  try {
    await markCheckpointFn("transaction", "running", {
      mode: "transaction",
    });
  } catch (error) {
    return {
      transactionStatus: "failed",
      checkpointStatus: "failed",
      migrationStatus: "checkpoint_failed",
      transactionCommitted: false,
      checkpointError: error.message,
      unsafeProjects: [],
    };
  }

  try {
    session = await startSession();
  } catch (error) {
    await markCheckpointFn("transaction", "failed", {
      error: error.message,
    }).catch(() => {});
    return {
      transactionStatus: "failed",
      checkpointStatus: "failed",
      migrationStatus: "transaction_failed",
      transactionCommitted: false,
      transactionError: error.message,
      unsafeProjects: [],
    };
  }

  let projectResult = { unsafeProjects: [] };
  try {
    await session.withTransaction(async () => {
      await migratePlatformRolesAndResumes(session);
      projectResult = await migrateProjects(session);
    });
    transactionCommitted = true;
  } catch (error) {
    await markCheckpointFn("transaction", "rolled_back", {
      error: error.message,
    }).catch(() => {});
    return {
      transactionStatus: "rolled_back",
      checkpointStatus: "persisted",
      migrationStatus: "rolled_back",
      transactionCommitted: false,
      transactionError: error.message,
      unsafeProjects: [],
    };
  } finally {
    await session.endSession();
  }

  const unsafeProjects = Array.isArray(projectResult?.unsafeProjects)
    ? [...projectResult.unsafeProjects]
    : [];
  const checkpointErrors = [];

  try {
    if (unsafeProjects.length) {
      await markCheckpointFn("projects", "requires_manual_review", {
        unsafeProjectCount: unsafeProjects.length,
        unsafeProjects,
      });
    } else {
      await markCheckpointFn("projects", "completed", {
        mode: "transaction",
      });
    }
  } catch (error) {
    checkpointErrors.push(error.message);
  }

  try {
    await markCheckpointFn("platform_roles_and_resumes", "completed", {
      mode: "transaction",
    });
  } catch (error) {
    checkpointErrors.push(error.message);
  }

  if (checkpointErrors.length) {
    await markCheckpointFn("transaction", "committed_checkpoint_failed", {
      transactionStatus: "committed",
      checkpointErrors,
    }).catch(() => {});
    return {
      transactionStatus: "committed",
      checkpointStatus: "committed_checkpoint_failed",
      migrationStatus: "committed_checkpoint_failed",
      transactionCommitted: true,
      checkpointError: checkpointErrors.join("; "),
      unsafeProjects,
    };
  }

  try {
    await markCheckpointFn("transaction", "completed", {
      mode: "transaction",
      unsafeProjectCount: unsafeProjects.length,
      projectStatus: unsafeProjects.length
        ? "requires_manual_review"
        : "completed",
    });
  } catch (error) {
    return {
      transactionStatus: "committed",
      checkpointStatus: "committed_checkpoint_failed",
      migrationStatus: "committed_checkpoint_failed",
      transactionCommitted: true,
      checkpointError: error.message,
      unsafeProjects,
    };
  }

  return {
    transactionStatus: "committed",
    checkpointStatus: "completed",
    migrationStatus: unsafeProjects.length
      ? "committed_requires_manual_review"
      : "completed",
    transactionCommitted: true,
    unsafeProjects,
  };
};

const migratePlatformRolesAndResumes = async (session) => {
  const users = await User.find(
    {},
    "_id role platformRole email resume_file_name resume_text resume_analysis_status resume_analyzed_at"
  ).lean();

  const explicitAllowlist = String(
    process.env.LEGACY_PLATFORM_ADMIN_ALLOWLIST || ""
  )
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const allowlist = new Set(explicitAllowlist);
  const allowlistConfigured = explicitAllowlist.length > 0;
  let legacyAdminsRequiringReview = 0;
  let platformRolesUpdated = 0;

  for (const user of users) {
    let platformRole = user.platformRole;

    if (user.role === "Admin" && allowlistConfigured &&
        (allowlist.has(String(user._id)) || allowlist.has(user.email))) {
      platformRole = "admin";
    } else if (user.role !== "Admin") {
      if (platformRole !== "admin") platformRole = "user";
    } else {
      legacyAdminsRequiringReview += 1;
    }

    if (user.platformRole !== platformRole && platformRole) {
      await User.updateOne(
        { _id: user._id },
        { $set: { platformRole } },
        session ? { session } : {}
      );
      platformRolesUpdated += 1;
    }

    if (user.resume_file_name || user.resume_text) {
      await Resume.updateOne(
        { userId: user._id, isPrimary: true },
        {
          $set: {
            userId: user._id,
            originalFilename: user.resume_file_name || "legacy-resume",
            storageKey: "",
            mimeType: "",
            fileSize: 0,
            uploadDate: user.resume_analyzed_at || new Date(),
            extractionStatus: user.resume_text ? "completed" : "not_available",
            analysisStatus: user.resume_analysis_status || "",
            extractedText: user.resume_text || "",
            aiMetadata: {},
            isPrimary: true,
          },
        },
        session
          ? { upsert: true, session }
          : { upsert: true }
      );
    }
  }

  return { platformRolesUpdated, legacyAdminsRequiringReview };
};

const migrateProjects = async (session) => {
  const projects = await Project.find(
    {},
    "_id created_by manager members primaryLeader teamRoles"
  ).lean();
  let userQuery = User.find({}, "_id");
  if (session) userQuery = userQuery.session(session);
  const users = await userQuery.lean();
  const existingUserIds = new Set(
    users.map((user) => String(user._id))
  );
  let projectsUpdated = 0;

  for (const project of projects) {
    const reconciliation = await reconcileProjectRoleMetadata(
      project,
      existingUserIds
    );
    if (!reconciliation.reconciled) {
      phaseReport.unsafeProjects.push({
        projectId: String(project._id),
        reason: reconciliation.unsafeReason,
        missingReferences: reconciliation.missingReferences || [],
      });
      continue;
    }

    if (reconciliation.changed) {
      await Project.updateOne(
        { _id: project._id },
        {
          $set: {
            primaryLeader: reconciliation.project.primaryLeader,
            members: reconciliation.project.members,
            teamRoles: reconciliation.project.teamRoles,
          },
        },
        session ? { session, runValidators: true } : { runValidators: true }
      );
      projectsUpdated += 1;
    }
  }

  return {
    projectsUpdated,
    unsafeProjects: [...phaseReport.unsafeProjects],
  };
};

const migrate = async () => {
  await connectDB();

  const useTransactions =
    String(process.env.MIGRATION_USE_TRANSACTIONS || "false")
      .toLowerCase() === "true";

  if (useTransactions) {
    const transactionResult = await executeTransactionMigration({
      startSession: () => mongoose.startSession(),
      migratePlatformRolesAndResumes,
      migrateProjects,
      markCheckpointFn: markCheckpoint,
    });

    phaseReport.transactionStatus = transactionResult.transactionStatus;
    phaseReport.checkpointStatus = transactionResult.checkpointStatus;
    phaseReport.migrationStatus = transactionResult.migrationStatus;

    if (transactionResult.transactionCommitted) {
      phaseReport.platformRoles = "completed";
      phaseReport.resumes = "completed";
      if (transactionResult.unsafeProjects.length) {
        phaseReport.projects = "requires_manual_review";
        phaseReport.unsafeProjects = transactionResult.unsafeProjects;
      } else {
        phaseReport.projects = "completed";
      }
      phaseReport.completed.push("platformRoles", "resumes");
      if (!transactionResult.unsafeProjects.length) {
        phaseReport.completed.push("projects");
      }
    } else {
      phaseReport.failed.push("transaction");
      phaseReport.platformRoles = "rolled_back";
      phaseReport.resumes = "rolled_back";
      phaseReport.projects = "rolled_back";
    }
  } else {
    try {
      await markCheckpoint("platform_roles_and_resumes", "running", {
        mode: "non_transaction",
      });
      const identity = await migratePlatformRolesAndResumes();
      phaseReport.platformRoles = "completed";
      phaseReport.resumes = "completed";
      phaseReport.completed.push("platformRoles", "resumes");
      phaseReport.identity = identity;
      await markCheckpoint("platform_roles_and_resumes", "completed", {
        mode: "non_transaction",
        result: identity,
      });
    } catch (error) {
      phaseReport.platformRoles = "partially_completed";
      phaseReport.resumes = "partially_completed";
      phaseReport.failed.push("platformRoles", "resumes");
      await markCheckpoint("platform_roles_and_resumes", "partially_completed", {
        mode: "non_transaction",
        error: error.message,
      }).catch(() => {});
      console.error("Platform role/resume migration phase failed:", error.message);
      throw error;
    }

    try {
      await markCheckpoint("projects", "running", {
        mode: "non_transaction",
      });
      const projectResult = await migrateProjects();
      phaseReport.projectsResult = projectResult;
      if (phaseReport.unsafeProjects.length) {
        phaseReport.projects = "requires_manual_review";
        await markCheckpoint("projects", "requires_manual_review", {
          mode: "non_transaction",
          result: projectResult,
          unsafeProjects: phaseReport.unsafeProjects,
        });
      } else {
        phaseReport.projects = "completed";
        phaseReport.completed.push("projects");
        await markCheckpoint("projects", "completed", {
          mode: "non_transaction",
          result: projectResult,
        });
      }
    } catch (error) {
      phaseReport.projects = "partially_completed";
      phaseReport.failed.push("projects");
      await markCheckpoint("projects", "partially_completed", {
        mode: "non_transaction",
        error: error.message,
      }).catch(() => {});
      console.error("Project reconciliation phase failed:", error.message);
      throw error;
    }
  }

  console.log("Phase 1 migration recovery report");
  console.log(`platformRoles=${phaseReport.platformRoles}`);
  console.log(`resumes=${phaseReport.resumes}`);
  console.log(`projects=${phaseReport.projects}`);
  console.log(`completed_phases=${phaseReport.completed.join(",") || "none"}`);
  console.log(`failed_phases=${phaseReport.failed.join(",") || "none"}`);
  console.log(`unsafe_projects=${phaseReport.unsafeProjects.length}`);
  if (phaseReport.unsafeProjects.length) {
    console.log("unsafe_project_report=manual_review_required");
  }
};

if (require.main === module) {
  migrate()
    .catch(() => {
      console.log("Phase 1 migration recovery report");
      console.log(`completed_phases=${phaseReport.completed.join(",") || "none"}`);
      console.log(`failed_phases=${phaseReport.failed.join(",") || "none"}`);
      console.log(`migration_status=PARTIAL_OR_FAILED`);
      console.log("recovery=rerun after resolving the reported failed phase");
      process.exitCode = 1;
    })
    .finally(async () => {
      await mongoose.disconnect();
    });
}

module.exports = {
  executeTransactionMigration,
  markCheckpoint,
  migrate,
};
