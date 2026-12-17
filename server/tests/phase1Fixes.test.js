const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const fs = require("node:fs");
const path = require("node:path");

const Project = require("../models/projectModel");
const MigrationCheckpoint =
  require("../models/migrationCheckpointModel");

test("project primary leader metadata rejects more than one primary leader", () => {
  const project = new Project({
    title: "Leader Test",
    created_by: "507f1f77bcf86cd799439011",
    primaryLeader: "507f1f77bcf86cd799439011",
    teamRoles: [
      { userId: "507f1f77bcf86cd799439011", role: "primary_leader" },
      { userId: "507f1f77bcf86cd799439012", role: "primary_leader" },
    ],
  });

  const error = project.validateSync();
  assert.ok(error);
  assert.match(error.message, /only one primary leader/i);
});

test("project team role metadata remains connected to authoritative fields", () => {
  const project = new Project({
    title: "Role Sync",
    created_by: "507f1f77bcf86cd799439011",
    primaryLeader: "507f1f77bcf86cd799439011",
    manager: "507f1f77bcf86cd799439012",
    members: [
      "507f1f77bcf86cd799439011",
      "507f1f77bcf86cd799439012",
      "507f1f77bcf86cd799439013",
    ],
    teamRoles: [
      { userId: "507f1f77bcf86cd799439011", role: "primary_leader" },
      { userId: "507f1f77bcf86cd799439012", role: "team_leader" },
      { userId: "507f1f77bcf86cd799439013", role: "member" },
    ],
  });

  assert.equal(project.validateSync(), undefined);
  assert.equal(project.primaryLeader.toString(), "507f1f77bcf86cd799439011");
  assert.equal(project.created_by.toString(), "507f1f77bcf86cd799439011");
});

test("platform admin middleware revalidates MongoDB and rejects stale roles", async () => {
  const userModelPath = require.resolve("../models/userModel");
  const middlewarePath = require.resolve("../middleware/platformAdminMiddleware");
  const previousUserModel = require.cache[userModelPath];
  const previousMiddleware = require.cache[middlewarePath];

  let currentRole = "admin";
  const userModule = new Module(userModelPath, module);
  userModule.filename = userModelPath;
  userModule.loaded = true;
  userModule.exports = {
    findById() {
      return {
        select() {
          return this;
        },
        async lean() {
          return { platformRole: currentRole };
        },
      };
    },
  };

  try {
    require.cache[userModelPath] = userModule;
    delete require.cache[middlewarePath];
    const middleware = require(middlewarePath);
    const responseFor = () => ({
      statusCode: 200,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(body) {
        this.body = body;
        return this;
      },
    });

    let continued = false;
    await middleware(
      { user: { id: "507f1f77bcf86cd799439011", platformRole: "admin" } },
      responseFor(),
      () => { continued = true; }
    );
    assert.equal(continued, true);

    currentRole = "user";
    const stale = responseFor();
    continued = false;
    await middleware(
      { user: { id: "507f1f77bcf86cd799439011", platformRole: "admin" } },
      stale,
      () => { continued = true; }
    );
    assert.equal(continued, false);
    assert.equal(stale.statusCode, 403);

    const legacyOnly = responseFor();
    continued = false;
    await middleware(
      { user: { id: "507f1f77bcf86cd799439011", role: "Admin", platformRole: "user" } },
      legacyOnly,
      () => { continued = true; }
    );
    assert.equal(continued, false);
    assert.equal(legacyOnly.statusCode, 403);
  } finally {
    delete require.cache[middlewarePath];
    delete require.cache[userModelPath];
    if (previousMiddleware) require.cache[middlewarePath] = previousMiddleware;
    if (previousUserModel) require.cache[userModelPath] = previousUserModel;
  }
});

test("skill workflow confidence threshold and canonical name validation are hardening checks", () => {
  const {
    getConfidenceThreshold,
    isValidCanonicalSkillName,
  } = require("../services/skillWorkflowService");

  const original = process.env.SKILL_AI_CONFIDENCE_THRESHOLD;
  delete process.env.SKILL_AI_CONFIDENCE_THRESHOLD;
  assert.equal(getConfidenceThreshold(), 80);

  process.env.SKILL_AI_CONFIDENCE_THRESHOLD = "85";
  assert.equal(getConfidenceThreshold(), 85);

  assert.equal(isValidCanonicalSkillName("Rust"), true);
  assert.equal(isValidCanonicalSkillName("x"), false);
  assert.equal(isValidCanonicalSkillName(""), false);

  if (original === undefined) delete process.env.SKILL_AI_CONFIDENCE_THRESHOLD;
  else process.env.SKILL_AI_CONFIDENCE_THRESHOLD = original;
});

test("project model rejects a primary leader absent from members", () => {
  const project = new Project({
    title: "Missing Leader Membership",
    created_by: "507f1f77bcf86cd799439011",
    primaryLeader: "507f1f77bcf86cd799439011",
    members: ["507f1f77bcf86cd799439012"],
    teamRoles: [
      { userId: "507f1f77bcf86cd799439011", role: "primary_leader" },
    ],
  });

  const error = project.validateSync();
  assert.ok(error);
  assert.match(error.message, /Primary leader must be included/i);
});

test("project migration reconciliation handles empty and partial role metadata", async () => {
  const { reconcileProjectRoleMetadata } =
    require("../services/projectMigrationService");

  const empty = {
    _id: "507f1f77bcf86cd799439010",
    created_by: "507f1f77bcf86cd799439011",
    members: ["507f1f77bcf86cd799439011", "507f1f77bcf86cd799439012"],
    primaryLeader: null,
    teamRoles: [],
  };
  const reconciledEmpty = await reconcileProjectRoleMetadata(empty);
  assert.equal(reconciledEmpty.reconciled, true);
  assert.equal(reconciledEmpty.project.primaryLeader, "507f1f77bcf86cd799439011");
  assert.equal(
    reconciledEmpty.project.teamRoles.filter((entry) => entry.role === "primary_leader").length,
    1
  );

  const rerun = await reconcileProjectRoleMetadata(reconciledEmpty.project);
  assert.equal(rerun.reconciled, true);
  assert.equal(rerun.changed, false);

  const conflicting = {
    _id: "507f1f77bcf86cd799439013",
    created_by: "507f1f77bcf86cd799439011",
    members: ["507f1f77bcf86cd799439011", "507f1f77bcf86cd799439012"],
    primaryLeader: "507f1f77bcf86cd799439011",
    teamRoles: [
      { userId: "507f1f77bcf86cd799439011", role: "primary_leader" },
      { userId: "507f1f77bcf86cd799439012", role: "primary_leader" },
    ],
  };
  const unsafe = await reconcileProjectRoleMetadata(conflicting);
  assert.equal(unsafe.reconciled, false);
  assert.equal(unsafe.unsafeReason, "conflicting_primary_leaders");
});

test("project migration reconciliation reports missing valid primary leader", async () => {
  const { reconcileProjectRoleMetadata } =
    require("../services/projectMigrationService");

  const result = await reconcileProjectRoleMetadata({
    created_by: null,
    members: ["507f1f77bcf86cd799439012"],
    primaryLeader: null,
    teamRoles: [],
  });
  assert.equal(result.reconciled, false);
  assert.equal(result.unsafeReason, "missing_valid_primary_leader");
});

test("project migration detects missing member, manager, leader and creator references", async () => {
  const { reconcileProjectRoleMetadata } =
    require("../services/projectMigrationService");
  const existingIds = new Set([
    "507f1f77bcf86cd799439011",
  ]);
  const project = {
    _id: "507f1f77bcf86cd799439100",
    created_by: "507f1f77bcf86cd799439099",
    manager: "507f1f77bcf86cd799439098",
    primaryLeader: "507f1f77bcf86cd799439097",
    members: [
      "507f1f77bcf86cd799439011",
      "507f1f77bcf86cd799439096",
    ],
    teamRoles: [
      { userId: "507f1f77bcf86cd799439097", role: "primary_leader" },
    ],
  };
  const result = await reconcileProjectRoleMetadata(project, existingIds);
  assert.equal(result.reconciled, false);
  assert.equal(result.unsafeReason, "missing_user_references");
  const types = result.missingReferences.map((item) => item.referenceType);
  assert.equal(types.includes("member"), true);
  assert.equal(types.includes("manager"), true);
  assert.equal(types.includes("primary_leader"), true);
  assert.equal(types.includes("creator"), true);
  assert.equal(project.members.length, 2);
});

test("project team-role synchronization preserves existing team leaders", () => {
  const { syncProjectTeamRoles } =
    require("../controllers/projectController");

  const project = {
    primaryLeader: "507f1f77bcf86cd799439011",
    manager: "507f1f77bcf86cd799439012",
    members: [
      "507f1f77bcf86cd799439011",
      "507f1f77bcf86cd799439012",
      "507f1f77bcf86cd799439013",
      "507f1f77bcf86cd799439014",
    ],
    teamRoles: [
      { userId: "507f1f77bcf86cd799439011", role: "primary_leader" },
      { userId: "507f1f77bcf86cd799439012", role: "team_leader" },
      { userId: "507f1f77bcf86cd799439013", role: "team_leader" },
      { userId: "507f1f77bcf86cd799439014", role: "member" },
    ],
  };

  project.members =
    project.members.filter((id) => id !== "507f1f77bcf86cd799439014");
  syncProjectTeamRoles(project);

  assert.equal(
    project.teamRoles.find((entry) => entry.userId === "507f1f77bcf86cd799439013").role,
    "team_leader"
  );
  assert.equal(
    project.teamRoles.some((entry) => entry.userId === "507f1f77bcf86cd799439014"),
    false
  );
  assert.equal(
    new Set(project.teamRoles.map((entry) => entry.userId)).size,
    project.teamRoles.length
  );

  project.manager = "507f1f77bcf86cd799439015";
  project.members.push("507f1f77bcf86cd799439015");
  syncProjectTeamRoles(project);
  assert.equal(
    project.teamRoles.find((entry) => entry.userId === "507f1f77bcf86cd799439013").role,
    "team_leader"
  );
});

test("project team-role synchronization rejects primary leader removal", () => {
  const { syncProjectTeamRoles } =
    require("../controllers/projectController");

  const project = {
    primaryLeader: "507f1f77bcf86cd799439011",
    manager: null,
    members: ["507f1f77bcf86cd799439012"],
    teamRoles: [
      { userId: "507f1f77bcf86cd799439011", role: "primary_leader" },
    ],
  };

  assert.throws(
    () => syncProjectTeamRoles(project),
    /Primary leader must be included/
  );
});

test("referenced project user validation deduplicates and detects missing users", async () => {
  const userModelPath = require.resolve("../models/userModel");
  const controllerPath = require.resolve("../controllers/projectController");
  const previousUserModel = require.cache[userModelPath];
  const previousController = require.cache[controllerPath];
  const Module = require("node:module");

  const existingIds = new Set([
    "507f1f77bcf86cd799439011",
    "507f1f77bcf86cd799439012",
  ]);
  const userModule = new Module(userModelPath, module);
  userModule.filename = userModelPath;
  userModule.loaded = true;
  userModule.exports = {
    find(filter) {
      const ids = filter._id.$in;
      return {
        lean: async () =>
          ids
            .filter((id) => existingIds.has(id))
            .map((_id) => ({ _id: _id })),
      };
    },
  };

  try {
    require.cache[userModelPath] = userModule;
    delete require.cache[controllerPath];
    const { validateReferencedProjectUsers } = require(controllerPath);

    const existing = await validateReferencedProjectUsers([
      "507f1f77bcf86cd799439011",
      "507f1f77bcf86cd799439011",
      "507f1f77bcf86cd799439012",
    ]);
    assert.equal(existing.valid, true);

    const missing = await validateReferencedProjectUsers([
      "507f1f77bcf86cd799439011",
      "507f1f77bcf86cd799439099",
    ]);
    assert.equal(missing.valid, false);
    assert.equal(missing.statusCode, 404);

    const malformed = await validateReferencedProjectUsers(["not-an-object-id"]);
    assert.equal(malformed.valid, false);
    assert.equal(malformed.statusCode, 400);
  } finally {
    delete require.cache[controllerPath];
    delete require.cache[userModelPath];
    if (previousController) require.cache[controllerPath] = previousController;
    if (previousUserModel) require.cache[userModelPath] = previousUserModel;
  }
});

test("unauthorized users cannot be project membership actors", () => {
  const { isAuthorizedProjectActor } =
    require("../controllers/projectController");

  const project = {
    primaryLeader: "507f1f77bcf86cd799439011",
    created_by: "507f1f77bcf86cd799439011",
    manager: "507f1f77bcf86cd799439012",
    members: ["507f1f77bcf86cd799439011", "507f1f77bcf86cd799439012"],
    teamRoles: [
      { userId: "507f1f77bcf86cd799439011", role: "primary_leader" },
      { userId: "507f1f77bcf86cd799439012", role: "team_leader" },
    ],
  };

  assert.equal(
    isAuthorizedProjectActor(project, { id: "507f1f77bcf86cd799439011" }),
    true
  );
  assert.equal(
    isAuthorizedProjectActor(project, { id: "507f1f77bcf86cd799439099" }),
    false
  );
  assert.equal(
    isAuthorizedProjectActor(project, { id: "507f1f77bcf86cd799439099", platformRole: "admin" }),
    false
  );
});

test("preflight script remains read-only", () => {
  const preflightPath = path.join(
    __dirname,
    "..",
    "scripts",
    "preflightPhase1.js"
  );
  const source = fs.readFileSync(preflightPath, "utf8");
  assert.doesNotMatch(source, /\.updateOne\s*\(/);
  assert.doesNotMatch(source, /\.deleteOne\s*\(/);
  assert.doesNotMatch(source, /\.deleteMany\s*\(/);
  assert.doesNotMatch(source, /\.create\s*\(/);
  assert.doesNotMatch(source, /\.findOneAndUpdate\s*\(/);
});

test("migration checkpoint model supports recovery statuses", () => {
  const allowed = [
    "running",
    "completed",
    "failed",
    "rolled_back",
    "partially_completed",
    "requires_manual_review",
    "committed_checkpoint_failed",
  ];
  const statusPath = MigrationCheckpoint.schema.path("status");

  for (const status of allowed) {
    assert.equal(statusPath.enumValues.includes(status), true);
  }
});

test("transaction helper reports successful commit and checkpoint completion", async () => {
  const { executeTransactionMigration } =
    require("../scripts/migratePhase1");
  const checkpoints = [];
  const session = {
    async withTransaction(callback) {
      await callback();
    },
    async endSession() {},
  };
  const result = await executeTransactionMigration({
    startSession: async () => session,
    migratePlatformRolesAndResumes: async () => {},
    migrateProjects: async () => {},
    markCheckpointFn: async (phase, status) => {
      checkpoints.push({ phase, status });
    },
  });

  assert.equal(result.transactionCommitted, true);
  assert.equal(result.unsafeProjects.length, 0);
  assert.equal(result.migrationStatus, "completed");
  assert.equal(result.transactionStatus, "committed");
  assert.equal(result.checkpointStatus, "completed");
  assert.equal(checkpoints.some((item) =>
    item.phase === "transaction" && item.status === "completed"
  ), true);
});

test("transaction helper reports rollback and never committed checkpoint failure as rollback", async () => {
  const { executeTransactionMigration } =
    require("../scripts/migratePhase1");
  const session = {
    async withTransaction() {
      throw new Error("mock transaction failure");
    },
    async endSession() {},
  };
  const rollback = await executeTransactionMigration({
    startSession: async () => session,
    migratePlatformRolesAndResumes: async () => {},
    migrateProjects: async () => {},
    markCheckpointFn: async () => {},
  });
  assert.equal(rollback.transactionCommitted, false);
  assert.equal(rollback.transactionStatus, "rolled_back");

  const committedSession = {
    async withTransaction(callback) {
      await callback();
    },
    async endSession() {},
  };
  let checkpointCalls = 0;
  const committedCheckpointFailure = await executeTransactionMigration({
    startSession: async () => committedSession,
    migratePlatformRolesAndResumes: async () => {},
    migrateProjects: async () => {},
    markCheckpointFn: async (_phase, status) => {
      checkpointCalls += 1;
      if (checkpointCalls > 1) throw new Error("checkpoint write failed");
    },
  });
  assert.equal(committedCheckpointFailure.transactionCommitted, true);
  assert.equal(committedCheckpointFailure.transactionStatus, "committed");
  assert.equal(
    committedCheckpointFailure.migrationStatus,
    "committed_checkpoint_failed"
  );
  assert.notEqual(
    committedCheckpointFailure.transactionStatus,
    "rolled_back"
  );
});

test("unsafe projects are excluded from completed transaction phases", async () => {
  const { executeTransactionMigration } =
    require("../scripts/migratePhase1");
  const session = {
    async withTransaction(callback) {
      await callback();
    },
    async endSession() {},
  };
  const previousUnsafe = require("../scripts/migratePhase1");
  const result = await executeTransactionMigration({
    startSession: async () => session,
    migratePlatformRolesAndResumes: async () => {},
    migrateProjects: async () => ({
      projectsUpdated: 1,
      unsafeProjects: [
        { projectId: "507f1f77bcf86cd799439010", reason: "missing_member" },
      ],
    }),
    markCheckpointFn: async (phase, status) => {
      if (phase === "projects") {
        assert.equal(status, "requires_manual_review");
      }
    },
  });

  assert.equal(result.transactionCommitted, true);
});
