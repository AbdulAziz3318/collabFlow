require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Domain = require("../models/domainModel");
const SkillCatalog = require("../models/skillCatalogModel");

const domains = [
  ["Frontend Development", "Frontend technologies and user interfaces"],
  ["Backend Development", "Server-side applications and APIs"],
  ["AI and Machine Learning", "Machine learning, AI and intelligent systems"],
  ["Database Development", "Databases and data storage"],
  ["DevOps and Cloud", "Cloud infrastructure, delivery and operations"],
];

const skills = [
  ["Frontend Development", "HTML"],
  ["Frontend Development", "CSS"],
  ["Frontend Development", "JavaScript", ["JS"]],
  ["Frontend Development", "TypeScript"],
  ["Frontend Development", "React.js", ["React", "ReactJS"]],
  ["Frontend Development", "Next.js", ["NextJS"]],
  ["Frontend Development", "Vue.js", ["Vue"]],
  ["Frontend Development", "Angular"],
  ["Frontend Development", "Vite"],
  ["Frontend Development", "Tailwind CSS"],
  ["Frontend Development", "Redux"],
  ["Frontend Development", "Figma"],
  ["Backend Development", "Node.js"],
  ["Backend Development", "Express.js"],
  ["Backend Development", "Python"],
  ["Backend Development", "Django"],
  ["Backend Development", "FastAPI"],
  ["Backend Development", "Java"],
  ["Backend Development", "Spring Boot"],
  ["Backend Development", "PHP"],
  ["Backend Development", "REST APIs", ["REST", "REST API"]],
  ["Backend Development", "GraphQL"],
  ["AI and Machine Learning", "Python"],
  ["AI and Machine Learning", "Machine Learning", ["ML"]],
  ["AI and Machine Learning", "Deep Learning", ["DL"]],
  ["AI and Machine Learning", "NLP", ["Natural Language Processing"]],
  ["AI and Machine Learning", "Computer Vision"],
  ["AI and Machine Learning", "TensorFlow"],
  ["AI and Machine Learning", "PyTorch"],
  ["AI and Machine Learning", "Scikit-learn", ["sklearn", "Scikit learn"]],
  ["AI and Machine Learning", "Generative AI"],
  ["AI and Machine Learning", "LangChain"],
  ["Database Development", "MongoDB"],
  ["Database Development", "MySQL"],
  ["Database Development", "PostgreSQL"],
  ["Database Development", "Redis"],
  ["Database Development", "Firebase"],
  ["Database Development", "SQL"],
  ["DevOps and Cloud", "Git"],
  ["DevOps and Cloud", "GitHub"],
  ["DevOps and Cloud", "Docker"],
  ["DevOps and Cloud", "Kubernetes"],
  ["DevOps and Cloud", "AWS"],
  ["DevOps and Cloud", "Azure"],
  ["DevOps and Cloud", "CI/CD"],
  ["DevOps and Cloud", "Linux"],
];

const seed = async () => {
  await connectDB();

  const domainMap = new Map();

  for (const [name, description] of domains) {
    const normalizedName = Domain.normalizeName(name);
    let domain = await Domain.findOne({ normalizedName });
    if (!domain) {
      domain = await Domain.create({
        name,
        normalizedName,
        description,
        slug: normalizedName.replace(/\s+/g, "-"),
        status: "active",
      });
    }
    domainMap.set(name, domain);
  }

  const skillMap = new Map();

  for (const [domainName, skillName, aliases = []] of skills) {
    const normalizedName = SkillCatalog.normalizeName(skillName);
    let skill = await SkillCatalog.findOne({ normalizedName });

    if (!skill) {
      skill = await SkillCatalog.create({
        name: skillName,
        normalizedName,
        description: "",
        category: domainName,
        domains: [domainMap.get(domainName)._id],
        aliases,
        status: "active",
        approvalSource: "seed",
      });
    } else {
      const domainId = domainMap.get(domainName)._id;
      let changed = false;
      if (!skill.domains.some((id) => id.toString() === domainId.toString())) {
        skill.domains.push(domainId);
        changed = true;
      }
      for (const alias of aliases) {
        const normalizedAlias = SkillCatalog.normalizeName(alias);
        if (normalizedAlias && !skill.aliases.includes(normalizedAlias)) {
          skill.aliases.push(normalizedAlias);
          changed = true;
        }
      }
      if (changed) await skill.save();
    }

    skillMap.set(normalizedName, skill);
  }

  console.log(
    `Skill catalogue seed complete: ${domainMap.size} domains, ${skillMap.size} unique skills`
  );
};

seed()
  .catch((error) => {
    console.error("Skill catalogue seed failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
