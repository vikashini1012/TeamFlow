import { Router } from "express";
import {
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword,
} from "../controllers/auth.controller";
import { authenticate, authRateLimit } from "../middleware/auth.middleware";

const router = Router();

router.post("/register", authRateLimit(8), register);
router.post("/login", authRateLimit(10), login);

router.get("/me", authenticate, getMe);

router.put("/profile", authenticate, updateProfile);
router.put(
  "/change-password",
  authenticate,
  changePassword
);

router.post("/forgot-password", authRateLimit(5), forgotPassword);
router.post("/reset-password", authRateLimit(5), resetPassword);

export default router;