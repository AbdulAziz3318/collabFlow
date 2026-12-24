const User = require("../models/userModel");

const platformAdminMiddleware = async (req, res, next) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    if (req.user.platformRole !== "admin") {
      return res.status(403).json({
        message: "Platform administrator access required",
      });
    }

    const user = await User.findById(req.user.id)
      .select("platformRole")
      .lean();

    if (!user) {
      return res.status(401).json({
        message: "Authenticated user no longer exists",
      });
    }

    if (user.platformRole !== "admin") {
      return res.status(403).json({
        message: "Platform administrator access is no longer active",
      });
    }

    req.platformAdmin = user;
    next();
  } catch (error) {
    console.error("Platform admin authorization error:", error);
    return res.status(500).json({
      message: "Unable to verify platform administrator access",
    });
  }
};

module.exports = platformAdminMiddleware;
