const mongoose = require("mongoose");

const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI?.trim();

  if (!mongoUri) {
    throw new Error(
      "MONGODB_URI is missing. Copy .env.example to .env in the server folder and set MONGODB_URI to your MongoDB connection string."
    );
  }

  try {
    const connection = await mongoose.connect(mongoUri);

    console.log(
      `MongoDB connected: ${
        connection.connection.host
      }`
    );
  } catch (error) {
    console.error(
      "MongoDB connection error:",
      error.message
    );
    throw error;
  }
};

module.exports = connectDB;
