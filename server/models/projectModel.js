const mongoose = require("mongoose");

const projectSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },

    status: {
      type: String,
      enum: [
        "Planning",
        "In Progress",
        "Completed",
      ],
      default: "Planning",
    },

    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    members: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    created_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },

    manager: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    primaryLeader: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },

    teamRoles: [
      {
        userId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        role: {
          type: String,
          enum: ["primary_leader", "team_leader", "member"],
          required: true,
        },
      },
    ],

    dueDate: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

projectSchema.set("toJSON", {
  transform: (doc, ret) => {
    ret.id = ret._id.toString();

    delete ret._id;
    delete ret.__v;
  },
});

projectSchema.path("teamRoles").validate(
  function validatePrimaryLeaderCount(teamRoles) {
    const primaryCount = (teamRoles || []).filter(
      (entry) => entry.role === "primary_leader"
    ).length;
    return primaryCount <= 1;
  },
  "A project can have only one primary leader"
);

projectSchema.path("teamRoles").validate(
  function validateUniqueTeamRoleEntries(teamRoles) {
    const seen = new Set();
    for (const entry of teamRoles || []) {
      if (!entry.userId) continue;
      const id = entry.userId.toString();
      if (seen.has(id)) return false;
      seen.add(id);
    }
    return true;
  },
  "A project user can have only one team role entry"
);

projectSchema.path("teamRoles").validate(
  function validatePrimaryLeaderRole(teamRoles) {
    if (!this.primaryLeader) return false;
    const primaryId = this.primaryLeader.toString();
    const entries = (teamRoles || []).filter(
      (entry) => entry.role === "primary_leader"
    );
    return entries.length === 1 &&
      entries[0].userId?.toString() === primaryId;
  },
  "Team role metadata must contain exactly one matching primary leader"
);

projectSchema.path("members").validate(
  function validatePrimaryLeaderMembership(members) {
    if (!this.primaryLeader) return false;
    const primaryId = this.primaryLeader.toString();
    return (members || []).some((id) => id.toString() === primaryId);
  },
  "Primary leader must be included in project members"
);

projectSchema.pre("validate", function enforceProjectMembershipMetadata() {
  const primaryEntries = (this.teamRoles || []).filter(
    (entry) => entry.role === "primary_leader"
  );

  if (primaryEntries.length > 1) {
    return;
  }

  if (!this.primaryLeader) return;

  const primaryId = this.primaryLeader.toString();
  const memberIds = (this.members || []).map((id) => id.toString());
  if (!memberIds.includes(primaryId)) {
    this.invalidate("members", "Primary leader must be included in project members");
  }

  if (primaryEntries.length === 0) {
    const managerId = this.manager?.toString();
    const deduplicated = new Map();
    for (const entry of this.teamRoles || []) {
      const userId = entry.userId?.toString();
      if (userId && !deduplicated.has(userId)) {
        deduplicated.set(userId, entry.role);
      }
    }
    this.teamRoles = [
      { userId: this.primaryLeader, role: "primary_leader" },
      ...Array.from(deduplicated)
        .filter(([userId]) => userId !== primaryId)
        .map(([userId, role]) => ({
          userId,
          role: role || (userId === managerId ? "team_leader" : "member"),
        })),
    ];
  }
});

module.exports =
  mongoose.model(
    "Project",
    projectSchema
  );