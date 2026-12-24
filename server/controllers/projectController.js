const Project = require(
  "../models/projectModel"
);

const Task = require(
  "../models/taskModel"
);

const User = require(
  "../models/userModel"
);

const mongoose = require("mongoose");
const {
  countSkillMatches,
  normalize,
} = require("../services/intelligenceService");

const isAuthorizedProjectActor = (project, user) => {
  if (!project || !user?.id) return false;

  if (
    project.manager?.toString() === user.id ||
    project.created_by?.toString() === user.id ||
    project.primaryLeader?.toString() === user.id
  ) {
    return true;
  }

  return (project.teamRoles || []).some(
    (entry) =>
      entry.userId?.toString() === user.id &&
      entry.role === "team_leader"
  );
};

const validateReferencedProjectUsers = async (referencedIds) => {
  const uniqueIds = [
    ...new Set(
      (Array.isArray(referencedIds) ? referencedIds : [])
        .filter(Boolean)
        .map((id) => id.toString())
    ),
  ];

  const malformedIds = uniqueIds.filter(
    (id) => !mongoose.isValidObjectId(id)
  );
  if (malformedIds.length) {
    return {
      valid: false,
      statusCode: 400,
      missingUserIds: [],
      malformedIds,
    };
  }

  if (!uniqueIds.length) {
    return {
      valid: true,
      statusCode: 200,
      missingUserIds: [],
      malformedIds: [],
    };
  }

  const users = await User.find(
    { _id: { $in: uniqueIds } },
    "_id"
  ).lean();
  const existingIds = new Set(users.map((user) => user._id.toString()));
  const missingUserIds = uniqueIds.filter((id) => !existingIds.has(id));

  return {
    valid: missingUserIds.length === 0,
    statusCode: missingUserIds.length ? 404 : 200,
    missingUserIds,
    malformedIds: [],
  };
};

const syncProjectTeamRoles = (project) => {
  const primaryLeaderId = project.primaryLeader?.toString();

  if (!primaryLeaderId) {
    throw new Error("A project must have exactly one valid primary leader");
  }

  const memberIds = (project.members || []).map((id) => id.toString());
  if (!memberIds.includes(primaryLeaderId)) {
    throw new Error("Primary leader must be included in project members");
  }

  const existingRoles = new Map();
  for (const entry of project.teamRoles || []) {
    const id = entry?.userId?.toString();
    if (!id || !["primary_leader", "team_leader", "member"].includes(entry.role)) continue;
    if (!memberIds.includes(id) && id !== primaryLeaderId) continue;
    if (!existingRoles.has(id)) existingRoles.set(id, entry.role);
  }

  existingRoles.set(primaryLeaderId, "primary_leader");

  const managerId = project.manager?.toString();
  if (managerId && managerId !== primaryLeaderId && memberIds.includes(managerId)) {
    existingRoles.set(managerId, "team_leader");
  }

  for (const memberId of memberIds) {
    const id = memberId?.toString();
    if (!id || id === primaryLeaderId) continue;
    if (!existingRoles.has(id)) existingRoles.set(id, "member");
  }

  project.teamRoles = [
    { userId: primaryLeaderId, role: "primary_leader" },
    ...Array.from(existingRoles)
      .filter(([id]) => id !== primaryLeaderId)
      .map(([id, role]) => ({ userId: id, role })),
  ];
};


// ================================
// GET PROJECTS
// ================================

const fetchProjects = async (
  req,
  res
) => {
  try {
    const userId = req.user.id;
    const role = req.user.role;

    let filter = {};

    if (role === "Member") {
      filter = {
        $or: [
          { members: userId },
          { created_by: userId },
        ],
      };
    } else if (role === "Manager") {
      filter = {
        $or: [
          {
            manager: userId,
          },
          {
            members: userId,
          },
          {
            created_by: userId,
          },
        ],
      };
    }

    const projects =
      await Project.find(filter)
        .populate(
          "members",
          "full_name memberId email role skills specialization experience_years"
        )
        .populate(
          "manager",
          "full_name memberId email role"
        )
        .sort({
          createdAt: -1,
        });

    const result =
      await Promise.all(
        projects.map(
          async (project) => {
            const totalTasks =
              await Task.countDocuments({
                project_id:
                  project._id,
              });

            const completedTasks =
              await Task.countDocuments({
                project_id:
                  project._id,
                status: "Completed",
              });

            const progress =
              totalTasks === 0
                ? 0
                : Math.round(
                    (completedTasks /
                      totalTasks) *
                      100
                  );

            const data =
              project.toObject();

            data.id =
              project._id.toString();

            data.totalTasks =
              totalTasks;

            data.completedTasks =
              completedTasks;

            data.progress =
              progress;

            delete data._id;
            delete data.__v;

            return data;
          }
        )
      );

    return res.status(200).json(
      result
    );
  } catch (error) {
    console.error(
      "Fetch projects error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to fetch projects",
    });
  }
};

const calculateSkillUsage = (
  resumeSkills,
  projectText,
  totalProjects,
  totalTasks
) => {
  const contentWords =
    String(projectText).match(
      /[\p{L}\p{N}]+(?:[+#]|\.[\p{L}\p{N}]+)*/gu
    )?.length || 0;
  const uniqueSkills = new Map();

  for (const value of resumeSkills) {
    const skill = String(value || "").trim();
    const key = normalize(skill);

    if (key && !uniqueSkills.has(key)) {
      uniqueSkills.set(key, skill);
    }
  }

  return {
    total_projects: totalProjects,
    total_tasks: totalTasks,
    content_words: contentWords,
    skills: Array.from(uniqueSkills.values()).map(
      (skill) => {
        const { mentions, matchedWords } =
          countSkillMatches(projectText, skill);

        return {
          skill,
          mentions,
          content_words: contentWords,
          matched_words: matchedWords,
          percentage: contentWords
            ? Number(
                ((matchedWords / contentWords) * 100).toFixed(2)
              )
            : 0,
        };
      }
    ),
  };
};

const fetchResumeSkillUsage = async (req, res) => {
  try {
    const userId = req.user?.id;

    if (!mongoose.isValidObjectId(userId)) {
      return res.status(401).json({
        message: "Invalid authentication",
      });
    }

    const user = await User.findById(userId)
      .select("skills")
      .lean();

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const projects = await Project.find({
      $or: [
        { created_by: userId },
        { manager: userId },
        { members: userId },
      ],
    })
      .select("_id title description")
      .lean();

    const projectIds = projects.map((project) => project._id);
    const tasks = await Task.find({
      $or: [
        { project_id: { $in: projectIds } },
        { assigned_to: userId },
      ],
    })
      .select("project_id title description")
      .lean();

    const projectText = [
      ...projects.flatMap((project) => [
        project.title,
        project.description,
      ]),
      ...tasks.flatMap((task) => [
        task.title,
        task.description,
      ]),
    ]
      .filter(Boolean)
      .join(" ");

    const result = calculateSkillUsage(
      Array.isArray(user.skills) ? user.skills : [],
      projectText,
      projects.length,
      tasks.length
    );

    return res.status(200).json(result);
  } catch (error) {
    console.error("Fetch resume skill usage error:", error);

    return res.status(500).json({
      message: "Failed to calculate resume skill usage",
    });
  }
};


// ================================
// GET ONE PROJECT
// ================================

const fetchProjectById = async (
  req,
  res
) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid project ID",
      });
    }

    const project =
      await Project.findById(
        req.params.id
      )
        .populate(
          "members",
          "full_name memberId email role skills specialization experience_years"
        )
        .populate(
          "manager",
          "full_name memberId email role"
        );

    if (!project) {
      return res.status(404).json({
        message:
          "Project not found",
      });
    }

    const userId = req.user.id;

    const isMember =
      project.members.some(
        (member) =>
          member._id.toString() ===
          userId
      );

    const isManager =
      project.manager?._id?.toString() ===
      userId;

    const isCreator =
      project.created_by?.toString() ===
      userId;

    const isTeamLeader =
      (project.teamRoles || []).some(
        (entry) =>
          entry.userId?.toString() === userId &&
          entry.role === "team_leader"
      );
    const isPrimaryLeader =
      project.primaryLeader?.toString() === userId;

    if (
      !isMember &&
      !isManager &&
      !isCreator &&
      !isTeamLeader &&
      !isPrimaryLeader
    ) {
      return res.status(403).json({
        message:
          "You do not have access to this project",
      });
    }

    const tasks =
      await Task.find({
        project_id:
          project._id,
      })
        .populate(
          "assigned_to",
          "full_name memberId email specialization"
        )
        .sort({
          createdAt: -1,
        });

    const totalTasks =
      tasks.length;

    const completedTasks =
      tasks.filter(
        (task) =>
          task.status ===
          "Completed"
      ).length;

    const progress =
      totalTasks === 0
        ? 0
        : Math.round(
            (completedTasks /
              totalTasks) *
              100
          );

    const projectData =
      project.toObject();

    projectData.id =
      project._id.toString();

    projectData.progress =
      progress;

    projectData.totalTasks =
      totalTasks;

    projectData.completedTasks =
      completedTasks;

    projectData.tasks =
      tasks;

    delete projectData._id;
    delete projectData.__v;

    return res.status(200).json(
      projectData
    );
  } catch (error) {
    console.error(
      "Fetch project error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to fetch project",
    });
  }
};


// ================================
// CREATE PROJECT
// ================================

const createProject = async (
  req,
  res
) => {
  try {
    const {
      title,
      description,
      status,
      members,
      dueDate,
      manager,
    } = req.body;

    if (!title?.trim()) {
      return res.status(400).json({
        message:
          "Project title is required",
      });
    }

    let managerId =
      manager || null;

    if (
      req.user.role === "Manager"
    ) {
      managerId =
        req.user.id;
    }

    const memberIds =
      Array.isArray(members)
        ? [...members]
        : [];

    if (
      managerId &&
      !memberIds.includes(
        managerId
      )
    ) {
      memberIds.push(
        managerId
      );
    }

    if (!memberIds.includes(req.user.id)) {
      memberIds.push(req.user.id);
    }

    const uniqueMemberIds = [...new Set(memberIds.map((id) => id.toString()))];
    if (uniqueMemberIds.some((id) => !mongoose.isValidObjectId(id))) {
      return res.status(400).json({
        message: "Invalid project member or manager ID",
      });
    }

    const referenceCheck =
      await validateReferencedProjectUsers(uniqueMemberIds);
    if (!referenceCheck.valid) {
      if (referenceCheck.statusCode === 400) {
        return res.status(400).json({
          message: "One or more project user references are malformed",
        });
      }
      return res.status(404).json({
        message: "One or more referenced users do not exist",
        missingUserIds: referenceCheck.missingUserIds,
      });
    }

    const teamRoles = [
      { userId: req.user.id, role: "primary_leader" },
    ];

    if (managerId && managerId.toString() !== req.user.id) {
      teamRoles.push({ userId: managerId, role: "team_leader" });
    }

    for (const memberId of memberIds) {
      const id = memberId?.toString();
      if (
        id &&
        id !== req.user.id &&
        id !== managerId?.toString()
      ) {
        teamRoles.push({ userId: id, role: "member" });
      }
    }

    const project =
      await Project.create({
        title: title.trim(),

        description:
          description?.trim() ||
          "",

        status:
          status || "Planning",

        members:
          uniqueMemberIds,

        created_by:
          req.user.id,

        manager:
          managerId,

        primaryLeader:
          req.user.id,

        teamRoles,

        dueDate:
          dueDate || "",
      });

    const populatedProject =
      await Project.findById(
        project._id
      )
        .populate(
          "members",
          "full_name memberId email role skills specialization"
        )
        .populate(
          "manager",
          "full_name memberId email role"
        );

    return res.status(201).json(
      populatedProject
    );
  } catch (error) {
    console.error(
      "Create project error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to create project",
    });
  }
};


// ================================
// UPDATE PROJECT
// ================================

const updateProject = async (
  req,
  res
) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid project ID",
      });
    }

    const project =
      await Project.findById(
        req.params.id
      );

    if (!project) {
      return res.status(404).json({
        message:
          "Project not found",
      });
    }

    if (!isAuthorizedProjectActor(project, req.user)) {
      return res.status(403).json({
        message:
          "Only the project manager can update this project",
      });
    }

    const updates = { ...req.body };
    delete updates.created_by;
    delete updates.primaryLeader;
    delete updates.teamRoles;

    if (Object.prototype.hasOwnProperty.call(req.body, "manager")) {
      if (req.body.manager !== null &&
          !mongoose.isValidObjectId(req.body.manager)) {
        return res.status(400).json({ message: "Invalid project manager" });
      }
      updates.manager = req.body.manager || null;
    }

    if (Object.prototype.hasOwnProperty.call(req.body, "members")) {
      if (!Array.isArray(req.body.members)) {
        return res.status(400).json({ message: "Project members must be an array" });
      }
      if (req.body.members.some((id) => !mongoose.isValidObjectId(id))) {
        return res.status(400).json({ message: "Invalid project member ID" });
      }
      updates.members = [...new Set(req.body.members.map((id) => id.toString()))];
    }

    delete updates._id;
    delete updates.__v;
    delete updates.id;
    Object.assign(project, updates);

    if (
      Object.prototype.hasOwnProperty.call(req.body, "members") ||
      Object.prototype.hasOwnProperty.call(req.body, "manager")
    ) {
      const referencedIds = [
        ...(project.members || []).map((id) => id.toString()),
        ...(project.manager ? [project.manager.toString()] : []),
        ...(project.primaryLeader ? [project.primaryLeader.toString()] : []),
        ...(project.created_by ? [project.created_by.toString()] : []),
      ];
      const referenceCheck =
        await validateReferencedProjectUsers(referencedIds);

      if (!referenceCheck.valid) {
        if (referenceCheck.statusCode === 400) {
          return res.status(400).json({
            message: "One or more project user references are malformed",
          });
        }
        return res.status(404).json({
          message: "One or more referenced users do not exist",
          missingUserIds: referenceCheck.missingUserIds,
        });
      }
    }

    const primaryLeaderId = project.primaryLeader?.toString();
    if (!primaryLeaderId) {
      return res.status(400).json({
        message: "Project primary leader is missing",
      });
    }

    const memberIds = (project.members || []).map((id) => id.toString());
    if (!memberIds.includes(primaryLeaderId)) {
      return res.status(400).json({
        message: "Primary leader cannot be removed from project members",
      });
    }

    if (project.manager &&
        !memberIds.includes(project.manager.toString())) {
      project.members = [...project.members, project.manager];
    }

    try {
      syncProjectTeamRoles(project);
    } catch (roleError) {
      return res.status(400).json({ message: roleError.message });
    }

    await project.save();

    return res.status(200).json(
      project
    );
  } catch (error) {
    console.error(
      "Update project error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to update project",
    });
  }
};


// ================================
// ADD REGISTERED MEMBER
// ================================

const addProjectMember = async (
  req,
  res
) => {
  try {
    const {
      userId,
    } = req.body;

    if (!userId) {
      return res.status(400).json({
        message:
          "User ID is required",
      });
    }

    if (
      !mongoose.isValidObjectId(req.params.id) ||
      !mongoose.isValidObjectId(userId)
    ) {
      return res.status(400).json({
        message: "Invalid project or user ID",
      });
    }

    const project =
      await Project.findById(
        req.params.id
      );

    if (!project) {
      return res.status(404).json({
        message:
          "Project not found",
      });
    }

    if (!isAuthorizedProjectActor(project, req.user)) {
      return res.status(403).json({
        message:
          "Only the project manager can add members",
      });
    }

    const user =
      await User.findById(
        userId
      );

    if (!user) {
      return res.status(404).json({
        message:
          "Registered user not found",
      });
    }

    const alreadyExists =
      project.members.some(
        (id) =>
          id.toString() ===
          userId
      );

    if (!alreadyExists) {
      project.members.push(
        userId
      );

      if (!project.teamRoles.some((entry) => entry.userId.toString() === userId)) {
        project.teamRoles.push({ userId, role: "member" });
      }

      syncProjectTeamRoles(project);
      await project.save();
    }

    const updated =
      await Project.findById(
        project._id
      )
        .populate(
          "members",
          "full_name memberId email role skills specialization experience_years"
        )
        .populate(
          "manager",
          "full_name memberId email role"
        );

    return res.status(200).json({
      message:
        "Member added successfully",
      project: updated,
    });
  } catch (error) {
    console.error(
      "Add member error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to add member",
    });
  }
};


// ================================
// REMOVE MEMBER
// ================================

const removeProjectMember =
  async (req, res) => {
    try {
      if (
        !mongoose.isValidObjectId(req.params.id) ||
        !mongoose.isValidObjectId(req.params.userId)
      ) {
        return res.status(400).json({
          message: "Invalid project or user ID",
        });
      }

      const referencedUser =
        await User.findById(req.params.userId).select("_id").lean();
      if (!referencedUser) {
        return res.status(404).json({
          message: "Referenced user does not exist",
        });
      }

      const project =
        await Project.findById(
          req.params.id
        );

      if (!project) {
        return res.status(404).json({
          message:
            "Project not found",
        });
      }

      if (!isAuthorizedProjectActor(project, req.user)) {
        return res.status(403).json({
          message:
            "Only the project manager can remove members",
        });
      }

      const primaryLeaderId =
        project.primaryLeader?.toString() ||
        project.created_by?.toString();

      if (primaryLeaderId === req.params.userId) {
        return res.status(400).json({
          message: "The primary leader cannot be removed from the project",
        });
      }

      project.members =
        project.members.filter(
          (memberId) =>
            memberId.toString() !==
            req.params.userId
        );

      project.teamRoles =
        project.teamRoles.filter(
          (entry) =>
            entry.userId.toString() !== req.params.userId
        );

      syncProjectTeamRoles(project);

      await project.save();

      return res.status(200).json({
        message:
          "Member removed successfully",
      });
    } catch (error) {
      console.error(
        "Remove member error:",
        error
      );

      return res.status(500).json({
        message:
          "Failed to remove member",
      });
    }
  };


// ================================
// DELETE PROJECT
// ================================

const removeProject = async (
  req,
  res
) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid project ID",
      });
    }

    const project =
      await Project.findById(
        req.params.id
      );

    if (!project) {
      return res.status(404).json({
        message:
          "Project not found",
      });
    }

    if (!isAuthorizedProjectActor(project, req.user)) {
      return res.status(403).json({
        message:
          "Only the project manager can delete this project",
      });
    }

    await Task.deleteMany({
      project_id:
        project._id,
    });

    await project.deleteOne();

    return res.status(200).json({
      message:
        "Project deleted successfully",
    });
  } catch (error) {
    console.error(
      "Delete project error:",
      error
    );

    return res.status(500).json({
      message:
        "Failed to delete project",
    });
  }
};


module.exports = {
  fetchProjects,
  fetchResumeSkillUsage,
  calculateSkillUsage,
  fetchProjectById,
  createProject,
  updateProject,
  removeProject,
  addProjectMember,
  removeProjectMember,
  isAuthorizedProjectActor,
  syncProjectTeamRoles,
  validateReferencedProjectUsers,
};