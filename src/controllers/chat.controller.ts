import { Request, Response } from "express";
import { app, io, onlineUsers } from "..";
import { MessageModel, UserModel } from "../models";

export class ChatController {
  public static async createUser(req: Request, res: Response) {
    try {
      const { fullName, avatar } = req.body;
      const user = await UserModel.create({ fullName, avatar });
      res.json(user);
    } catch (error) {
      console.log(error);
      res.status(500).json({ message: "Internal server error" });
    }
  }

  public static async getMe(req: Request, res: Response) {
    try {
      const user = req.body.user;
      if (!user) {
        res.status(404).json({ message: "User not found" });
        return;
      }

      res.json(user);
    } catch (error) {
      console.log(error);
      res.status(500).json({ message: "Internal server error" });
    }
  }

  public static async getChats(req: Request, res: Response) {
    try {
      const user = req.body.user;

      const regexEscape = (str: any): string =>
        str?.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") || "";
      const { search } = req.query;

      const chats = await MessageModel.aggregate([
        {
          $match: {
            $or: [{ from: user._id }, { to: user._id }],
          },
        },
        {
          $sort: { createdAt: -1 },
        },
        {
          $group: {
            _id: {
              $cond: [{ $eq: ["$from", user._id] }, "$to", "$from"],
            },
            lastMessage: { $first: "$$ROOT" },
            unreadCount: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ["$to", user._id] },
                      { $eq: ["$read", false] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
        {
          $lookup: {
            from: "User",
            localField: "_id",
            foreignField: "_id",
            as: "user",
          },
        },
        {
          $unwind: "$user",
        },
        ...(search
          ? [
              {
                $match: {
                  "user.fullName": {
                    $regex: regexEscape(search),
                    $options: "i",
                  },
                },
              },
            ]
          : []),
        {
          $project: {
            fullName: "$user.fullName",
            avatar: "$user.avatar",
            unreadCount: 1,
            lastMessage: "$lastMessage",
          },
        },
        {
          $sort: { "lastMessage.createdAt": -1 },
        },
      ]);
      const chatsWithOnline = chats.map((chat: Record<string, any>) => ({
        ...chat,
        online: Boolean(onlineUsers[chat._id]?.length),
      }));

      res.json(chatsWithOnline);
    } catch (error) {
      console.log(error);
      res.status(500).json({ message: "Internal server error" });
    }
  }

  public static async getMessages(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { user } = req.body;
      const messages = await MessageModel.find({
        $or: [
          { from: id, to: user._id },
          { to: id, from: user._id },
        ],
      }).sort({ createdAt: 1 });
      res.json(messages);

      const unreadMessages = messages
        .filter((m) => !m.read && m.to === user._id)
        .map((m) => m._id);

      if (unreadMessages.length > 0) {
        await MessageModel.updateMany(
          { _id: { $in: unreadMessages } },
          { read: true }
        );

        io.to(onlineUsers[id]).emit("read", user._id);
      }
    } catch (error) {
      console.log(error);
      res.status(500).json({ message: "Internal server error" });
    }
  }

  public static async sendMessage(req: Request, res: Response) {
    try {
      const { to, text, image } = req.body;
      if (!text && !image) {
        res.status(400).json({ message: "Bad request" });
        return;
      }
      const toUser = await UserModel.exists({ _id: to });
      if (!toUser) {
        res.status(404).json({ message: "User not found" });
        return;
      }
      const message = await MessageModel.create({
        from: req.body.user._id,
        to,
        text,
        image,
      });
      io.to(onlineUsers[to]).emit("message", message);
      res.json(message);
    } catch (error) {
      console.log(error);
      res.status(500).json({ message: "Internal server error" });
    }
  }
}
