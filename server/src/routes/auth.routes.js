import { Router } from "express";
import rateLimit from "express-rate-limit";
import { register } from "../controllers/auth.controller.js";
import { validate } from "../middleware/validate.js";
import { registerSchema } from "../validations/auth.validation.js";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    data: null,
    error: { message: "Too many auth requests, please try again later" },
  },
});

router.post("/register", authLimiter, validate(registerSchema), register);

export default router;