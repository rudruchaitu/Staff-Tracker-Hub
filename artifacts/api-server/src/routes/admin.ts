import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { attendanceTable, usersTable } from "@workspace/db";
import { eq, and, gte, lte, sql } from "drizzle-orm";
import jwt from "jsonwebtoken";
import {
  GetAdminAttendanceQueryParams,
  GetAdminStatsQueryParams,
  ExportAttendanceQueryParams,
  GetLocationsQueryParams,
} from "@workspace/api-zod";
// @ts-ignore
import * as XLSX from "xlsx";

const router: IRouter = Router();
const ADMIN_TOKEN_SECRET = process.env.ADMIN_TOKEN_SECRET || "admin-secret-key-2024";

function verifyAdminToken(token: string): boolean {
  try {
    const decoded = jwt.verify(token, ADMIN_TOKEN_SECRET) as { role: string };
    return decoded.role === "admin";
  } catch {
    return false;
  }
}

function formatTime(timeStr: string): string {
  try {
    const [hours, minutes] = timeStr.split(":").map(Number);
    const period = hours >= 12 ? "pm" : "am";
    const displayHours = hours % 12 || 12;
    return `${String(displayHours).padStart(2, "0")}:${String(minutes).padStart(2, "0")} ${period}`;
  } catch {
    return timeStr;
  }
}

function formatDate(dateStr: string): string {
  try {
    const date = new Date(dateStr + "T00:00:00");
    return date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

router.get("/attendance", async (req, res) => {
  const parseResult = GetAdminAttendanceQueryParams.safeParse(req.query);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid query params" });
    return;
  }

  const { adminToken, location, dateFrom, dateTo, timeFrom, timeTo } = parseResult.data;

  if (!verifyAdminToken(adminToken)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const conditions: ReturnType<typeof eq>[] = [];

  if (dateFrom) {
    conditions.push(gte(attendanceTable.date, dateFrom));
  }
  if (dateTo) {
    conditions.push(lte(attendanceTable.date, dateTo));
  }
  if (timeFrom) {
    conditions.push(gte(attendanceTable.time, timeFrom));
  }
  if (timeTo) {
    conditions.push(lte(attendanceTable.time, timeTo));
  }

  let query = db
    .select({
      id: attendanceTable.id,
      userId: attendanceTable.userId,
      fullName: usersTable.fullName,
      mobileNumber: usersTable.mobileNumber,
      location: usersTable.location,
      latitude: attendanceTable.latitude,
      longitude: attendanceTable.longitude,
      address: attendanceTable.address,
      date: attendanceTable.date,
      time: attendanceTable.time,
      status: attendanceTable.status,
    })
    .from(attendanceTable)
    .innerJoin(usersTable, eq(attendanceTable.userId, usersTable.id));

  if (location) {
    conditions.push(eq(usersTable.location, location));
  }

  const rawRecords = conditions.length > 0
    ? await query.where(and(...conditions)).orderBy(sql`${attendanceTable.date} DESC, ${attendanceTable.time} DESC`)
    : await query.orderBy(sql`${attendanceTable.date} DESC, ${attendanceTable.time} DESC`);

  const records = rawRecords.map((r) => ({
    id: r.id,
    userId: r.userId,
    fullName: r.fullName,
    mobileNumber: r.mobileNumber,
    location: r.location,
    latitude: parseFloat(r.latitude),
    longitude: parseFloat(r.longitude),
    address: r.address || "",
    date: formatDate(r.date),
    time: formatTime(r.time),
    status: r.status,
  }));

  res.json({ records, total: records.length });
});

router.get("/stats", async (req, res) => {
  const parseResult = GetAdminStatsQueryParams.safeParse(req.query);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid query params" });
    return;
  }

  const { adminToken } = parseResult.data;

  if (!verifyAdminToken(adminToken)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const today = new Date().toISOString().split("T")[0];

  const [totalStaffResult, todayRecordsResult, allRecordsResult] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(usersTable),
    db
      .select({ count: sql<number>`count(*)` })
      .from(attendanceTable)
      .where(eq(attendanceTable.date, today)),
    db.select({ count: sql<number>`count(*)` }).from(attendanceTable),
  ]);

  res.json({
    totalStaff: Number(totalStaffResult[0].count),
    todayRecords: Number(todayRecordsResult[0].count),
    allRecords: Number(allRecordsResult[0].count),
  });
});

router.get("/export", async (req, res) => {
  const parseResult = ExportAttendanceQueryParams.safeParse(req.query);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid query params" });
    return;
  }

  const { format, adminToken, location, dateFrom, dateTo } = parseResult.data;

  if (!verifyAdminToken(adminToken)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const conditions: ReturnType<typeof eq>[] = [];

  if (dateFrom) {
    conditions.push(gte(attendanceTable.date, dateFrom));
  }
  if (dateTo) {
    conditions.push(lte(attendanceTable.date, dateTo));
  }

  let query = db
    .select({
      id: attendanceTable.id,
      fullName: usersTable.fullName,
      mobileNumber: usersTable.mobileNumber,
      location: usersTable.location,
      latitude: attendanceTable.latitude,
      longitude: attendanceTable.longitude,
      address: attendanceTable.address,
      date: attendanceTable.date,
      time: attendanceTable.time,
      status: attendanceTable.status,
    })
    .from(attendanceTable)
    .innerJoin(usersTable, eq(attendanceTable.userId, usersTable.id));

  if (location) {
    conditions.push(eq(usersTable.location, location));
  }

  const rawRecords = conditions.length > 0
    ? await query.where(and(...conditions)).orderBy(sql`${attendanceTable.date} DESC`)
    : await query.orderBy(sql`${attendanceTable.date} DESC`);

  const data = rawRecords.map((r, i) => ({
    "#": i + 1,
    "Staff Name": r.fullName,
    "Mobile Number": r.mobileNumber,
    "Work Location": r.location,
    "Latitude": r.latitude,
    "Longitude": r.longitude,
    "Address": r.address || "",
    "Date": formatDate(r.date),
    "Time": formatTime(r.time),
    "Status": r.status,
  }));

  if (format === "csv") {
    const headers = Object.keys(data[0] || {
      "#": "", "Staff Name": "", "Mobile Number": "", "Work Location": "",
      "Latitude": "", "Longitude": "", "Address": "", "Date": "", "Time": "", "Status": ""
    });
    const csvRows = [
      headers.join(","),
      ...data.map((row) =>
        headers.map((h) => `"${String((row as Record<string, string | number>)[h] || "").replace(/"/g, '""')}"`).join(",")
      ),
    ];
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=attendance.csv");
    res.send(csvRows.join("\n"));
    return;
  }

  if (format === "xlsx") {
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Attendance");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", "attachment; filename=attendance.xlsx");
    res.send(buf);
    return;
  }

  res.status(400).json({ error: "Invalid format" });
});

router.get("/locations", async (req, res) => {
  const parseResult = GetLocationsQueryParams.safeParse(req.query);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid query params" });
    return;
  }

  const { adminToken } = parseResult.data;

  if (!verifyAdminToken(adminToken)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const result = await db
    .selectDistinct({ location: usersTable.location })
    .from(usersTable)
    .orderBy(usersTable.location);

  res.json({ locations: result.map((r) => r.location) });
});

export default router;
