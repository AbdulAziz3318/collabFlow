const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const platformAdminMiddleware = require("../middleware/platformAdminMiddleware");
const {
  listDomains,
  searchSkills,
  listMySkills,
  selectSkill,
  removeMySkill,
  submitSkillRequest,
  listMyRequests,
  listPendingRequests,
  reviewSkillRequest,
} = require("../controllers/catalogController");

const router = express.Router();

router.get("/domains", authMiddleware, listDomains);
router.get("/skills", authMiddleware, searchSkills);
router.get("/skills/me", authMiddleware, listMySkills);
router.post("/skills/:skillId/select", authMiddleware, selectSkill);
router.delete("/skills/selections/:selectionId", authMiddleware, removeMySkill);
router.post("/skills/requests", authMiddleware, submitSkillRequest);
router.get("/skills/requests/me", authMiddleware, listMyRequests);

router.get(
  "/skills/requests/pending",
  authMiddleware,
  platformAdminMiddleware,
  listPendingRequests
);
router.patch(
  "/skills/requests/:requestId/review",
  authMiddleware,
  platformAdminMiddleware,
  reviewSkillRequest
);

module.exports = router;
