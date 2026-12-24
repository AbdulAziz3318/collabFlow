const test = require("node:test");
const assert = require("node:assert/strict");

const Project = require("../models/projectModel");
const Task = require("../models/taskModel");
const User = require("../models/userModel");
const {
  calculateSkillUsage,
  fetchResumeSkillUsage,
} = require("../controllers/projectController");
const {
  countSkillMatches,
  extractSkills,
} = require("../services/intelligenceService");

const mockModels = ({ user, projects, tasks }) => {
  const originals = {
    userFindById: User.findById,
    projectFind: Project.find,
    taskFind: Task.find,
  };
  let projectFilter;
  let taskFilter;

  User.findById = () => ({
    select: () => ({
      lean: async () => user,
    }),
  });

  Project.find = (filter) => {
    projectFilter = filter;
    return {
      select: () => ({
        lean: async () => projects,
      }),
    };
  };

  Task.find = (filter) => {
    taskFilter = filter;
    return {
      select: () => ({
        lean: async () => tasks,
      }),
    };
  };

  return {
    getProjectFilter: () => projectFilter,
    getTaskFilter: () => taskFilter,
    restore: () => {
      User.findById = originals.userFindById;
      Project.find = originals.projectFind;
      Task.find = originals.taskFind;
    },
  };
};

const responseRecorder = () => ({
  statusCode: null,
  body: null,
  status(statusCode) {
    this.statusCode = statusCode;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test("counts actual alias words without double-counting overlapping skill names", () => {
  const result = calculateSkillUsage(
    ["React", "Machine Learning", "React"],
    "React.js for React users; ML for machine learning",
    2,
    3
  );
  const react = result.skills.find((skill) => skill.skill === "React");
  const machineLearning = result.skills.find(
    (skill) => skill.skill === "Machine Learning"
  );

  assert.equal(result.content_words, 8);
  assert.equal(react.mentions, 2);
  assert.equal(react.matched_words, 2);
  assert.equal(react.percentage, 25);
  assert.equal(machineLearning.mentions, 2);
  assert.equal(machineLearning.matched_words, 3);
  assert.equal(machineLearning.percentage, 37.5);
  assert.equal(result.skills.length, 2);
  assert.deepEqual(extractSkills("C++ developer"), ["C++"]);
  assert.deepEqual(
    countSkillMatches("React.js React React-based", "React"),
    { mentions: 3, matchedWords: 3 }
  );
});

test("returns zero usage for empty content", () => {
  const result = calculateSkillUsage(["React"], "", 0, 0);

  assert.equal(result.content_words, 0);
  assert.equal(result.total_projects, 0);
  assert.equal(result.total_tasks, 0);
  assert.equal(result.skills[0].percentage, 0);
});

test("analytics include projects the user belongs to and tasks assigned to them", async () => {
  const userId = "507f1f77bcf86cd799439011";
  const projectId = "507f1f77bcf86cd799439012";
  const mocks = mockModels({
    user: { skills: ["React", "Machine Learning"] },
    projects: [
      {
        _id: projectId,
        title: "React initiative",
        description: "Build React user interface",
      },
    ],
    tasks: [
      {
        project_id: projectId,
        title: "React feature",
        description: "Use React.js",
      },
      {
        project_id: null,
        title: "Apply ML",
        description: "Machine learning model",
      },
    ],
  });
  const response = responseRecorder();

  try {
    await fetchResumeSkillUsage(
      { user: { id: userId } },
      response
    );
  } finally {
    mocks.restore();
  }

  assert.equal(response.statusCode, 200);
  assert.deepEqual(mocks.getProjectFilter(), {
    $or: [
      { created_by: userId },
      { manager: userId },
      { members: userId },
    ],
  });
  assert.deepEqual(mocks.getTaskFilter(), {
    $or: [
      { project_id: { $in: [projectId] } },
      { assigned_to: userId },
    ],
  });
  assert.equal(response.body.total_projects, 1);
  assert.equal(response.body.total_tasks, 2);
  assert.equal(response.body.content_words, 15);
  assert.equal(
    response.body.skills.find((skill) => skill.skill === "React").percentage,
    26.67
  );
  assert.equal(
    response.body.skills.find(
      (skill) => skill.skill === "Machine Learning"
    ).percentage,
    20
  );
});

test("assigned tasks are analyzed even when the user has no associated projects", async () => {
  const userId = "507f1f77bcf86cd799439011";
  const mocks = mockModels({
    user: { skills: ["React"] },
    projects: [],
    tasks: [
      {
        project_id: null,
        title: "Build React view",
        description: "",
      },
    ],
  });
  const response = responseRecorder();

  try {
    await fetchResumeSkillUsage(
      { user: { id: userId } },
      response
    );
  } finally {
    mocks.restore();
  }

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.total_projects, 0);
  assert.equal(response.body.total_tasks, 1);
  assert.equal(response.body.content_words, 3);
  assert.equal(response.body.skills[0].percentage, 33.33);
});

test("empty project and task collections return extracted skills at zero usage", async () => {
  const mocks = mockModels({
    user: { skills: ["React"] },
    projects: [],
    tasks: [],
  });
  const response = responseRecorder();

  try {
    await fetchResumeSkillUsage(
      { user: { id: "507f1f77bcf86cd799439011" } },
      response
    );
  } finally {
    mocks.restore();
  }

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.total_projects, 0);
  assert.equal(response.body.total_tasks, 0);
  assert.equal(response.body.content_words, 0);
  assert.deepEqual(response.body.skills, [
    {
      skill: "React",
      mentions: 0,
      content_words: 0,
      matched_words: 0,
      percentage: 0,
    },
  ]);
});
