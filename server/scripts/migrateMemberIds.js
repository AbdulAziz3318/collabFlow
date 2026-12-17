require("dotenv").config();

const mongoose = require("mongoose");
mongoose.set("autoIndex", false);

const connectDB = require("../config/db");
const User = require("../models/userModel");
const Counter = require("../models/counterModel");
const { migrateExistingMemberIds } = require("../services/memberIdMigration");

const run = async () => {
  try {
    await connectDB();
    const result = await migrateExistingMemberIds();
    await User.createIndexes();
    await Counter.createIndexes();
    console.log(
      `Member ID migration complete: assigned ${result.assigned} ID(s); counter is ${result.sequenceValue}.`
    );
  } catch (error) {
    console.error("Member ID migration failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

run();
