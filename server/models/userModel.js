const mongoose = require("mongoose");

const userSchema =
  new mongoose.Schema(
    {
      full_name: {
        type: String,
        required: true,
        trim: true,
      },

      email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
      },

      memberId: {
        type: String,
        required: true,
        unique: true,
        sparse: true,
        immutable: true,
        match: /^CF-\d{3,}$/,
      },

      password: {
        type: String,
        required: true,
      },

      role: {
        type: String,
        enum: [
          "Admin",
          "Manager",
          "Member",
        ],
        default: "Member",
      },

      platformRole: {
        type: String,
        enum: ["admin", "user"],
        default: "user",
        index: true,
      },

      headline: {
        type: String,
        default: "",
        trim: true,
        maxlength: 160,
      },

      bio: {
        type: String,
        default: "",
        trim: true,
        maxlength: 2000,
      },

      location: {
        type: String,
        default: "",
        trim: true,
        maxlength: 160,
      },

      phone: {
        type: String,
        default: "",
        trim: true,
        maxlength: 40,
      },

      website: {
        type: String,
        default: "",
        trim: true,
        maxlength: 500,
      },

      githubUrl: {
        type: String,
        default: "",
        trim: true,
        maxlength: 500,
      },

      linkedinUrl: {
        type: String,
        default: "",
        trim: true,
        maxlength: 500,
      },

      college: {
        type: String,
        default: "",
        trim: true,
        maxlength: 200,
      },

      degree: {
        type: String,
        default: "",
        trim: true,
        maxlength: 200,
      },

      graduationYear: {
        type: Number,
        default: null,
        min: 1900,
        max: 2200,
      },

      availability: {
        type: String,
        enum: ["", "available", "busy", "not_available"],
        default: "",
      },

      profileCompleted: {
        type: Boolean,
        default: false,
      },

      skills: {
        type: [String],
        default: [],
      },

      specialization: {
        type: String,
        default: "",
      },

      experience_years: {
        type: Number,
        default: 0,
      },

      resume_file_name: {
        type: String,
        default: "",
      },

      resume_analysis_status: {
        type: String,
        enum: [
          "",
          "completed",
          "unavailable",
        ],
        default: "",
      },

      resume_text: {
        type: String,
        default: "",
      },
      normalized_skills: {
        type: [String],
        default: [],
      },
      skill_categories: {
        type: mongoose.Schema.Types.Mixed,
        default: {},
      },
      skill_evidence: {
        type: [mongoose.Schema.Types.Mixed],
        default: [],
      },
      primary_domain: {
        type: String,
        default: "",
      },
      secondary_domain: {
        type: String,
        default: "",
      },
      domain_scores: {
        type: mongoose.Schema.Types.Mixed,
        default: {},
      },
      confidence_score: {
        type: Number,
        default: 0,
      },
      evidence: {
        type: [String],
        default: [],
      },
      project_analysis: {
        type: mongoose.Schema.Types.Mixed,
        default: {},
      },
      recommendations: {
        type: mongoose.Schema.Types.Mixed,
        default: {},
      },
      model_version: {
        type: String,
        default: "",
      },
      resume_analyzed_at: {
        type: Date,
        default: null,
      },
      professional_role: {
        type: String,
        default: "",
      },
      technology_ecosystem: {
        type: String,
        default: "",
      },
      technology_relationships: {
        type: [mongoose.Schema.Types.Mixed],
        default: [],
      },
      proposed_domains: {
        type: [mongoose.Schema.Types.Mixed],
        default: [],
      },
      classification_method: {
        type: String,
        default: "",
      },
      llm_usage: {
        type: mongoose.Schema.Types.Mixed,
        default: {},
      },
    },
    {
      timestamps: true,
    }
  );

userSchema.set(
  "toJSON",
  {
    transform: (
      doc,
      ret
    ) => {
      ret.id =
        ret._id.toString();

      delete ret._id;
      delete ret.__v;
      delete ret.password;

      ret.has_resume_text =
        typeof ret.resume_text === "string" &&
        ret.resume_text.trim().length > 0;

      /*
       Don't expose full resume
       text to frontend.
      */
      delete ret.resume_text;

      return ret;
    },
  }
);

module.exports =
  mongoose.model(
    "User",
    userSchema
  );