import mongoose from "mongoose";
import { LABEL_COLORS } from "../constants/boards.js";

const labelSubSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    color: { type: String, enum: LABEL_COLORS, required: true },
  },
  { _id: false }
);

const checklistItemSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true, maxlength: 200 },
    done: { type: Boolean, default: false },
  },
  { _id: true }
);

const cardSchema = new mongoose.Schema(
  {
    boardId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Board",
      required: true,
    },
    listId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "List",
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 200,
    },
    description: {
      type: String,
      default: "",
      maxlength: 5000,
    },
    position: {
      type: Number,
      required: true,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    reminderOffsetMinutes: {
      type: Number,
      enum: [60, 1440],
      default: null,
    },
    reminderSentAt: {
      type: Date,
      default: null,
    },
    labels: {
      type: [labelSubSchema],
      default: [],
    },
    assignees: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    checklist: {
      type: [checklistItemSchema],
      default: [],
    },
    archived: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

cardSchema.index({ listId: 1, archived: 1, position: 1 });
cardSchema.index({ boardId: 1, archived: 1 });
cardSchema.index({ archived: 1, reminderSentAt: 1, dueDate: 1 });

export const Card = mongoose.model("Card", cardSchema);