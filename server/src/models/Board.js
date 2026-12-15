import mongoose from "mongoose";
import { BOARD_COLORS, LABEL_COLORS } from "../constants/boards.js";

const boardLabelSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    color: {
      type: String,
      enum: LABEL_COLORS,
      required: true,
    },
  },
  { _id: true }
);

const boardSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    color: {
      type: String,
      enum: BOARD_COLORS,
      default: "blue",
    },
    labels: {
      type: [boardLabelSchema],
      default: undefined,
    },
    archived: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

boardSchema.index({ workspaceId: 1, archived: 1, createdAt: -1 });

export const Board = mongoose.model("Board", boardSchema);