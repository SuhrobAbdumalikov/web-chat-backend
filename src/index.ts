import http from "http";
import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import { Server } from "socket.io";
import { UserModel } from "./models";
import { auth } from "./middlewares";
import { ChatController } from "./controllers/chat.controller";
import mongoose from "mongoose";

dotenv.config();

export const app = express();
mongoose
  .connect(process.env.DB_URL || "")
  .then(() => console.log("DB connected"));
export const onlineUsers: Record<string, string[]> = {};
app.use(express.json());
app.use(cors());

// === Routes ===

// GET
app.get("/me", auth, ChatController.getMe);
app.get("/chats", auth, ChatController.getChats);
app.get("/chat/:id", auth, ChatController.getMessages);

// POST
app.post("/user", ChatController.createUser);
app.post("/message", auth, ChatController.sendMessage);

// === Routes ===

const server = http.createServer(app);
export const io = new Server(server, {
  cors: {
    origin: "*",
  },
});

io.on("connection", async (socket) => {
  const user = await UserModel.findById(socket.handshake.auth.token);
  if (!user) {
    return socket.disconnect();
  }

  if (!onlineUsers[user._id]?.includes(socket.id)) {
    onlineUsers[user._id] = [...(onlineUsers[user._id] || []), socket.id];
  }

  socket.broadcast.emit("online", user._id);

  socket.on("disconnect", async () => {
    onlineUsers[user._id] = onlineUsers[user._id]?.filter(
      (id) => id !== socket.id
    );

    socket.broadcast.emit("offline", user._id);
  });
});

server.listen(8080, () => {
  console.log("Server is running on port 8080");
});
