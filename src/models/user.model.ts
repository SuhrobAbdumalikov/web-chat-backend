import { randomUUID } from "crypto";
import { model, Schema } from "mongoose";

const scheme = new Schema({
  _id: { type: String, default: randomUUID },
  fullName: { type: String, required: true },
  avatar: String,
});

export const UserModel = model("User", scheme, "User");
