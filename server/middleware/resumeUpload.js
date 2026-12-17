
const multer = require("multer");
const path = require("path");

// Store uploaded file temporarily in memory
const storage = multer.memoryStorage();

// Check uploaded file type
const fileFilter = (req, file, cb) => {

  const extension = path
    .extname(file.originalname)
    .toLowerCase();

  const allowedExtensions = [
    ".pdf",
    ".docx",
    ".txt"
  ];

  const allowedMimeTypes = [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "text/plain",
    "application/octet-stream"
  ];

  if (
    allowedExtensions.includes(extension) &&
    (
      allowedMimeTypes.includes(file.mimetype) ||
      extension === ".txt"
    )
  ) {
    return cb(null, true);
  }

  cb(
    new Error("Only PDF, DOCX and TXT files are allowed.")
  );
};

// Configure upload
const upload = multer({

  storage: storage,

  fileFilter: fileFilter,

  limits: {
    fileSize: 5 * 1024 * 1024
  }

});

module.exports = upload;
