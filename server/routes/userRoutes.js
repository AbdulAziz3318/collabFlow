
const express = require("express");

const authMiddleware = require("../middleware/authMiddleware");

const upload = require("../middleware/resumeUpload");

const {
  searchUsers
} = require("../controllers/userController");

const {
  uploadResume,
  reanalyzeResume,
} = require("../controllers/resumeController");


const router = express.Router();


// Existing user search route
router.get(
  "/search",
  authMiddleware,
  searchUsers
);


// New resume upload route
router.post(
  "/resume",
  authMiddleware,
  upload.single("resume"),
  uploadResume
);

router.post(
  "/resume/reanalyze",
  authMiddleware,
  reanalyzeResume
);


// Handle upload errors
router.use((err, req, res, next) => {

  if (err instanceof require("multer").MulterError) {

    return res.status(400).json({
      message: err.message
    });

  }

  if (err) {

    return res.status(400).json({
      message: err.message
    });

  }

  next();

});


module.exports = router;
