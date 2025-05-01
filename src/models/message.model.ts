import { randomUUID } from "crypto";
import { model, Schema } from "mongoose";

const scheme = new Schema(
  {
    _id: { type: String, default: randomUUID },
    from: { type: String, required: true, ref: "User" },
    to: { type: String, required: true, ref: "User" },
    read: { type: Boolean, default: false },
    text: String,
    image: String,
  },
  { timestamps: true }
);

export const MessageModel = model("Message", scheme, "Message");
