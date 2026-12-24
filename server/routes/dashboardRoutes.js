const express = require("express");

const router = express.Router();

const authMiddleware = require(
  "../middleware/authMiddleware"
);

const {
  fetchStats,
} = require("../controllers/dashboardController");

router.get(
  "/stats",
  authMiddleware,
  fetchStats
);

module.exports = router;