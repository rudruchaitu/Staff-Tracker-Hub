import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { attendanceTable, usersTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import jwt from "jsonwebtoken";
import {
  MarkAttendanceBody,
  GetTodayAttendanceQueryParams,
  GetAttendanceStatsQueryParams,
} from "@workspace/api-zod";

const router: IRouter = Router();
const JWT_SECRET = process.env.JWT_SECRET || "attendance-secret-key-2024";

router.post("/mark", async (req, res) => {
  const parseResult = MarkAttendanceBody.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }

  const { userId, token, latitude, longitude, address } = parseResult.data;

  try {
    jwt.verify(token, JWT_SECRET);
  } catch {
    res.status(401).json({ error: "Invalid or expired session" });
    return;
  }

  const users = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);

  if (users.length === 0) {
    res.status(401).json({ error: "User not found" });
    return;
  }

  const user = users[0];
  const today = new Date().toISOString().split("T")[0];
  const now = new Date();
  const timeStr = now.toTimeString().split(" ")[0];

  const existing = await db
    .select()
    .from(attendanceTable)
    .where(
      and(
        eq(attendanceTable.userId, userId),
        eq(attendanceTable.date, today)
      )
    )
    .limit(1);

  if (existing.length > 0) {
    res.status(400).json({ error: "Attendance already marked for today" });
    return;
  }

  const [record] = await db
    .insert(attendanceTable)
    .values({
      userId,
      latitude: latitude.toString(),
      longitude: longitude.toString(),
      address: address || null,
      date: today,
      time: timeStr,
      status: "present",
    })
    .returning();

  res.status(201).json({
    id: record.id,
    userId: record.userId,
    fullName: user.fullName,
    mobileNumber: user.mobileNumber,
    location: user.location,
    latitude: parseFloat(record.latitude),
    longitude: parseFloat(record.longitude),
    address: record.address || "",
    date: record.date,
    time: record.time,
    status: record.status,
  });
});

router.get("/today", async (req, res) => {
  const parseResult = GetTodayAttendanceQueryParams.safeParse(req.query);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid query params" });
    return;
  }

  const { userId } = parseResult.data;
  const today = new Date().toISOString().split("T")[0];

  const records = await db
    .select()
    .from(attendanceTable)
    .where(
      and(
        eq(attendanceTable.userId, userId),
        eq(attendanceTable.date, today)
      )
    )
    .limit(1);

  if (records.length === 0) {
    res.json({ marked: false });
    return;
  }

  const record = records[0];
  const users = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);

  const user = users[0];

  res.json({
    marked: true,
    record: {
      id: record.id,
      userId: record.userId,
      fullName: user?.fullName || "",
      mobileNumber: user?.mobileNumber || "",
      location: user?.location || "",
      latitude: parseFloat(record.latitude),
      longitude: parseFloat(record.longitude),
      address: record.address || "",
      date: record.date,
      time: record.time,
      status: record.status,
    },
  });
});

router.get("/stats", async (req, res) => {
  const parseResult = GetAttendanceStatsQueryParams.safeParse(req.query);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid query params" });
    return;
  }

  const { userId } = parseResult.data;

  const users = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);

  if (users.length === 0) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const user = users[0];
  const joinDate = user.createdAt;

  // Count total attendance records (present days)
  const [presentResult] = await db
    .select({ count: sql<number>`count(*)` })
    .from(attendanceTable)
    .where(eq(attendanceTable.userId, userId));

  const totalPresent = Number(presentResult.count);

  // Calculate working days (Mon–Sat) from joinDate to today
  function countWorkingDays(start: Date, end: Date): number {
    let count = 0;
    const cur = new Date(start);
    cur.setHours(0, 0, 0, 0);
    const endD = new Date(end);
    endD.setHours(0, 0, 0, 0);
    while (cur <= endD) {
      const dow = cur.getDay();
      if (dow !== 0) { // Exclude Sunday only
        count++;
      }
      cur.setDate(cur.getDate() + 1);
    }
    return count;
  }

  const today = new Date();
  const totalWorkingDays = countWorkingDays(joinDate, today);
  const totalAbsent = Math.max(0, totalWorkingDays - totalPresent);
  const attendancePercentage = totalWorkingDays > 0
    ? Math.round((totalPresent / totalWorkingDays) * 100 * 10) / 10
    : 0;

  res.json({
    totalPresent,
    totalAbsent,
    totalWorkingDays,
    attendancePercentage,
    joinDate: joinDate.toISOString().split("T")[0],
  });
});

export default router;
