const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("../models/userModel");
const { generateMemberId } = require("../services/memberIdService");

const register = async (req, res) => {
  try {
    const {
      full_name,
      email,
      password,
    } = req.body || {};

    const normalizedName =
      typeof full_name === "string" ? full_name.trim() : "";
    const normalizedEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";

    if (!normalizedName || !normalizedEmail || typeof password !== "string") {
      return res.status(400).json({
        message: "Full name, email and password are required",
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({
        message: "Enter a valid email address",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must contain at least 6 characters",
      });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      return res.status(409).json({
        message: "Email already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const session = await mongoose.startSession();
    let user;

    try {
      await session.withTransaction(async () => {
        const duplicate = await User.findOne({ email: normalizedEmail })
          .session(session);

        if (duplicate) {
          const error = new Error("Email already exists");
          error.code = "DUPLICATE_EMAIL";
          throw error;
        }

        const memberId = await generateMemberId(session);
        const [createdUser] = await User.create(
          [{
            full_name: normalizedName,
            email: normalizedEmail,
            password: hashedPassword,
            role: "Member",
            platformRole: "user",
            memberId,
          }],
          { session }
        );
        user = createdUser;
      });
    } finally {
      await session.endSession();
    }

    return res.status(201).json({
      success: true,
      message: "Registration Successful",
      user: user.toJSON(),
    });
  } catch (error) {
    if (
      error.code === "DUPLICATE_EMAIL" ||
      (error.code === 11000 && error.keyPattern?.email)
    ) {
      return res.status(409).json({
        message: "Email already exists",
      });
    }

    console.error("Register error:", error);

    return res.status(500).json({
      message: "Registration failed",
    });
  }
};

const login = async (req, res) => {
  try {
    // `email` is retained for compatibility with older clients. New clients
    // may send `identifier` so the same field can accept email or Member ID.
    const rawIdentifier = req.body?.identifier ?? req.body?.email;
    const { password } = req.body || {};

    if (typeof rawIdentifier !== "string" || typeof password !== "string" || !password) {
      return res.status(400).json({
        message: "Email or Member ID and password are required",
      });
    }

    const identifier = rawIdentifier.trim();
    if (!identifier) {
      return res.status(400).json({
        message: "Email or Member ID and password are required",
      });
    }

    let user;
    if (/^CF-\d{3,}$/i.test(identifier)) {
      user = await User.findOne({ memberId: identifier.toUpperCase() });
    } else if (/^[a-f\d]{24}$/i.test(identifier)) {
      // Keep support for legacy clients that used MongoDB document IDs.
      user = await User.findById(identifier);
    } else {
      user = await User.findOne({ email: identifier.toLowerCase() });
    }

    // Use the same response for an unknown account and an incorrect password
    // so the endpoint does not disclose whether an account exists.
    if (!user) {
      return res.status(401).json({
        message: "Invalid email, Member ID or password",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        message: "Invalid email, Member ID or password",
      });
    }

    if (!process.env.JWT_SECRET) {
      console.error("Login error: JWT_SECRET is not configured");
      return res.status(500).json({
        message: "Authentication is temporarily unavailable",
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        platformRole: user.platformRole || "user",
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.status(200).json({
      success: true,
      message: "Login Successful",
      token,
      user: user.toJSON(),
    });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({
      message: "Login failed. Please try again.",
    });
  }
};

const me = async (req, res) => {
  try {
    const user = await User.findById(
      req.user.id
    );

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    return res.status(200).json(
      user.toJSON()
    );
  } catch (error) {
    console.error("Profile error:", error);

    return res.status(500).json({
      message: error.message,
    });
  }
};
const resetPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        message: "Current password and new password are required",
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        message: "New password must contain at least 6 characters",
      });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const passwordMatch = await bcrypt.compare(
      currentPassword,
      user.password
    );

    if (!passwordMatch) {
      return res.status(400).json({
        message: "Current password is incorrect",
      });
    }

    const samePassword = await bcrypt.compare(
      newPassword,
      user.password
    );

    if (samePassword) {
      return res.status(400).json({
        message: "New password must be different from current password",
      });
    }

    const hashedPassword = await bcrypt.hash(
      newPassword,
      10
    );

    user.password = hashedPassword;

    await user.save();

    return res.status(200).json({
      message: "Password reset successfully",
    });
  } catch (error) {
    console.error("Reset password error:", error);

    return res.status(500).json({
      message: "Failed to reset password",
    });
  }
};
module.exports = {
  register,
  login,
  me,
  resetPassword,
};