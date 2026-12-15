import { env } from "../config/env.js";
import { Board } from "../models/Board.js";
import { Card } from "../models/Card.js";
import { User } from "../models/User.js";
import { sendDueReminderEmail } from "../utils/mailer.js";

export async function processDueReminders({ now = new Date() } = {}) {
  const candidates = await Card.find({
    archived: false,
    dueDate: { $ne: null },
    reminderOffsetMinutes: { $in: [60, 1440] },
    reminderSentAt: null,
    "assignees.0": { $exists: true },
  }).select("boardId title dueDate reminderOffsetMinutes assignees");

  let sentCount = 0;

  for (const card of candidates) {
    const triggerMs =
      new Date(card.dueDate).getTime() - card.reminderOffsetMinutes * 60_000;
    if (triggerMs > now.getTime()) {
      continue;
    }

    // Claim atomically so concurrent ticks/instances cannot send duplicates
    const claimed = await Card.findOneAndUpdate(
      { _id: card._id, reminderSentAt: null },
      { $set: { reminderSentAt: now } },
      { returnDocument: "after" }
    );
    if (!claimed) {
      continue;
    }

    const [board, assignees] = await Promise.all([
      Board.findById(card.boardId).select("title archived"),
      User.find({ _id: { $in: card.assignees } }).select("name email"),
    ]);

    if (!board || board.archived) {
      continue;
    }

    const cardUrl = `${env.clientUrl}/boards/${board._id}?card=${card._id}`;

    for (const user of assignees) {
      try {
        await sendDueReminderEmail({
          to: user.email,
          recipientName: user.name,
          cardTitle: card.title,
          boardTitle: board.title,
          dueDate: card.dueDate,
          cardUrl,
        });
        sentCount += 1;
      } catch (err) {
        console.error("Failed to send due reminder email:", err.message);
      }
    }
  }

  return sentCount;
}

export function startReminderScheduler(intervalMs = 60_000) {
  if (env.nodeEnv === "test") return null;

  const timer = setInterval(() => {
    processDueReminders().catch((err) => {
      console.error("Reminder scheduler error:", err.message);
    });
  }, intervalMs);

  timer.unref?.();
  return timer;
}
