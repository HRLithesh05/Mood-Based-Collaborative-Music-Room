import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      default: "",
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
    },
    registrationStatus: {
      type: String,
      enum: ["pending_spotify", "active"],
      default: "active",
      index: true,
    },
    avatarUrl: {
      type: String,
      default: "",
    },
    spotifyId: {
      type: String,
      default: "",
      index: true,
    },
    spotifyProduct: {
      type: String,
      default: "",
    },
    spotifyAccessToken: {
      type: String,
      default: "",
    },
    spotifyRefreshToken: {
      type: String,
      default: "",
    },
    spotifyTokenExpiresAt: {
      type: Number,
      default: 0,
    },
    refreshTokenVersion: {
      type: Number,
      default: 0,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

export const User = mongoose.models.User || mongoose.model("User", userSchema);
