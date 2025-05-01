import { NextFunction, Request, Response } from "express";
import { UserModel } from "../models";

export const auth = async (req: Request, res: Response, next: NextFunction) => {
  if (!req.headers.authorization) {
    res.status(403).json({ message: "unauthorized" });
    return;
  }

  const user = await UserModel.findById(req.headers.authorization);

  if (!user) {
    res.status(403).json({ message: "no user" });
    return;
  }

  req.body = { ...(req.body || {}), user };
  next();
};
