import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, otpsTable } from "@workspace/db";
import { eq, and, gt } from "drizzle-orm";
import jwt from "jsonwebtoken";
import {
  SignupBody,
  RequestOtpBody,
  VerifyOtpBody,
  AdminLoginBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

const JWT_SECRET = process.env.JWT_SECRET || "attendance-secret-key-2024";
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123";
const ADMIN_TOKEN_SECRET = process.env.ADMIN_TOKEN_SECRET || "admin-secret-key-2024";

function generateOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

router.post("/signup", async (req, res) => {
  const parseResult = SignupBody.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid input: " + JSON.stringify(parseResult.error.issues) });
    return;
  }

  const { fullName, mobileNumber, location, role } = parseResult.data;

  if (!/^\d{10}$/.test(mobileNumber)) {
    res.status(400).json({ error: "Mobile number must be exactly 10 digits" });
    return;
  }

  const existing = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.mobileNumber, mobileNumber))
    .limit(1);

  if (existing.length > 0) {
    res.status(409).json({ error: "Mobile number already registered" });
    return;
  }

  await db.insert(usersTable).values({
    fullName,
    mobileNumber,
    location,
    role,
  });

  res.status(201).json({ message: "Account created successfully" });
});

router.post("/login/request-otp", async (req, res) => {
  const parseResult = RequestOtpBody.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }

  const { fullName, mobileNumber } = parseResult.data;

  const users = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.mobileNumber, mobileNumber))
    .limit(1);

  if (users.length === 0) {
    res.status(404).json({ error: "User not found. Please sign up first." });
    return;
  }

  const user = users[0];

  if (user.fullName.toLowerCase().trim() !== fullName.toLowerCase().trim()) {
    res.status(404).json({ error: "Name does not match our records." });
    return;
  }

  const otp = generateOtp();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await db.insert(otpsTable).values({
    userId: user.id,
    otp,
    used: false,
    expiresAt,
  });

  res.json({
    message: "OTP generated successfully",
    otp,
  });
});

router.post("/login/verify-otp", async (req, res) => {
  const parseResult = VerifyOtpBody.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }

  const { mobileNumber, otp } = parseResult.data;

  const users = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.mobileNumber, mobileNumber))
    .limit(1);

  if (users.length === 0) {
    res.status(400).json({ error: "User not found" });
    return;
  }

  const user = users[0];
  const now = new Date();

  const otpRecords = await db
    .select()
    .from(otpsTable)
    .where(
      and(
        eq(otpsTable.userId, user.id),
        eq(otpsTable.otp, otp),
        eq(otpsTable.used, false),
        gt(otpsTable.expiresAt, now)
      )
    )
    .limit(1);

  if (otpRecords.length === 0) {
    res.status(400).json({ error: "Invalid or expired OTP" });
    return;
  }

  await db
    .update(otpsTable)
    .set({ used: true })
    .where(eq(otpsTable.id, otpRecords[0].id));

  const token = jwt.sign(
    { userId: user.id, mobileNumber: user.mobileNumber, role: user.role },
    JWT_SECRET,
    { expiresIn: "24h" }
  );

  res.json({
    token,
    user: {
      id: user.id,
      fullName: user.fullName,
      mobileNumber: user.mobileNumber,
      location: user.location,
      role: user.role,
    },
  });
});

router.post("/admin/login", async (req, res) => {
  const parseResult = AdminLoginBody.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }

  const { username, password } = parseResult.data;

  if (username !== ADMIN_USERNAME || password !== ADMIN_PASSWORD) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const token = jwt.sign(
    { role: "admin", username },
    ADMIN_TOKEN_SECRET,
    { expiresIn: "24h" }
  );

  res.json({
    token,
    user: {
      id: 0,
      fullName: "Admin",
      mobileNumber: "0000000000",
      location: "Admin",
      role: "admin",
    },
  });
});

export default router;
