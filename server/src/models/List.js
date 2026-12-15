import mongoose from "mongoose";
import { LIST_COLORS } from "../constants/boards.js";

const listSchema = new mongoose.Schema(
  {
    boardId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Board",
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 80,
    },
    position: {
      type: Number,
      required: true,
    },
    color: {
      type: String,
      enum: LIST_COLORS,
      default: "default",
    },
    limit: {
      type: Number,
      min: 1,
      max: 100,
      default: null,
    },
    archived: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

listSchema.index({ boardId: 1, archived: 1, position: 1 });

export const List = mongoose.model("List", listSchema);