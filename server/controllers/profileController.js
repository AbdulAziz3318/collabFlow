const mongoose = require("mongoose");
const User = require("../models/userModel");

const profileFields = [
  "headline",
  "bio",
  "location",
  "phone",
  "website",
  "githubUrl",
  "linkedinUrl",
  "college",
  "degree",
  "specialization",
  "graduationYear",
  "availability",
];

const isValidOptionalHttpUrl = (value) => {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

const getMyProfile = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.user?.id)) {
      return res.status(401).json({ message: "Invalid authentication" });
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    return res.status(200).json(user.toJSON());
  } catch (error) {
    console.error("Get profile error:", error);
    return res.status(500).json({ message: "Failed to load profile" });
  }
};

const updateMyProfile = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.user?.id)) {
      return res.status(401).json({ message: "Invalid authentication" });
    }

    const updates = {};
    for (const field of profileFields) {
      if (Object.prototype.hasOwnProperty.call(req.body || {}, field)) {
        updates[field] = req.body[field];
      }
    }

    for (const field of ["website", "githubUrl", "linkedinUrl"]) {
      if (Object.prototype.hasOwnProperty.call(updates, field) &&
          !isValidOptionalHttpUrl(updates[field])) {
        return res.status(400).json({
          message: `${field} must be a valid HTTP or HTTPS URL`,
        });
      }
    }

    if (Object.prototype.hasOwnProperty.call(updates, "graduationYear")) {
      if (updates.graduationYear !== null &&
          (!Number.isInteger(Number(updates.graduationYear)) ||
           Number(updates.graduationYear) < 1900 ||
           Number(updates.graduationYear) > 2200)) {
        return res.status(400).json({ message: "Graduation year is invalid" });
      }
      updates.graduationYear =
        updates.graduationYear === null ? null : Number(updates.graduationYear);
    }

    if (Object.prototype.hasOwnProperty.call(updates, "availability") &&
        !["", "available", "busy", "not_available"].includes(updates.availability)) {
      return res.status(400).json({ message: "Availability is invalid" });
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    Object.assign(user, updates);
    user.profileCompleted = profileFields
      .filter((field) => field !== "phone")
      .every((field) => {
        const value = user[field];
        return value !== "" && value !== null && value !== undefined;
      });

    await user.save();
    return res.status(200).json(user.toJSON());
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({
        message: "Profile data is invalid",
        details: Object.values(error.errors).map((item) => item.message),
      });
    }
    console.error("Update profile error:", error);
    return res.status(500).json({ message: "Failed to update profile" });
  }
};

module.exports = { getMyProfile, updateMyProfile };
