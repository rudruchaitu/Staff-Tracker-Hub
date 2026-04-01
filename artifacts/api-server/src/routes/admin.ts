import { Router, type IRouter, Request } from "express";
import { db } from "@workspace/db";
import { attendanceTable, usersTable } from "@workspace/db";
import { eq, and, gte, lte, sql } from "drizzle-orm";
import jwt from "jsonwebtoken";
import multer from "multer";
import {
  GetAdminAttendanceQueryParams,
  GetAdminStatsQueryParams,
  ExportAttendanceQueryParams,
  GetLocationsQueryParams,
} from "@workspace/api-zod";
// @ts-ignore
import * as XLSX from "xlsx";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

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

router.post("/import", upload.single("file"), async (req: Request, res) => {
  const adminToken = req.query.adminToken as string;

  if (!adminToken || !verifyAdminToken(adminToken)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  if (!req.file) {
    res.status(400).json({ error: "No file uploaded. Please upload a CSV or Excel file." });
    return;
  }

  const { mimetype, originalname, buffer } = req.file;
  const ext = originalname.split(".").pop()?.toLowerCase();
  const isCsv = mimetype === "text/csv" || ext === "csv";
  const isXlsx = mimetype === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" || ext === "xlsx" || ext === "xls";

  if (!isCsv && !isXlsx) {
    res.status(400).json({ error: "Invalid file format. Please upload correct CSV/Excel file." });
    return;
  }

  let rows: Record<string, string>[] = [];

  try {
    const wb = XLSX.read(buffer, { type: "buffer", cellDates: true });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    rows = XLSX.utils.sheet_to_json(sheet, { raw: false, defval: "" });
  } catch {
    res.status(400).json({ error: "Invalid file format. Please upload correct CSV/Excel file." });
    return;
  }

  if (rows.length === 0) {
    res.status(400).json({ error: "File is empty or has no data rows." });
    return;
  }

  const REQUIRED_ALIASES: Record<string, string[]> = {
    "Name":          ["name", "employee name", "full name", "staff name", "employee", "emp name", "emp. name"],
    "Mobile Number": ["mobile number", "mobile", "phone", "phone number", "contact", "mobile no", "phone no", "contact number", "mobilenumber", "mob", "mob no", "mob. no"],
    "Location":      ["location", "location name", "branch", "office", "place", "area", "work location", "site", "loc", "loc."],
    "Date":          ["date", "attendance date", "check in date", "checkin date", "att. date", "att date"],
    "Time":          ["time", "attendance time", "check in time", "checkin time", "check-in time", "att. time", "att time"],
    "Status":        ["status", "attendance status", "present/absent", "att. status"],
  };

  const OPTIONAL_ALIASES: Record<string, string[]> = {
    "Latitude":  ["latitude", "lat", "gps lat", "gps latitude", "y"],
    "Longitude": ["longitude", "lon", "lng", "long", "gps lon", "gps longitude", "gps lng", "x"],
  };

  function findHeader(row: Record<string, string>, aliases: string[]): string | undefined {
    const rawKeys = Object.keys(row);
    return rawKeys.find((k) => {
      const norm = k.trim().toLowerCase();
      return aliases.some((a) => norm === a || norm.includes(a) || a.includes(norm));
    });
  }

  const missing = Object.entries(REQUIRED_ALIASES)
    .filter(([, aliases]) => !findHeader(rows[0], aliases))
    .map(([col]) => col);

  if (missing.length > 0) {
    res.status(400).json({
      error: `Invalid file format. Missing required columns: ${missing.join(", ")}. Required: Name, Mobile Number, Location, Date, Time, Status`,
    });
    return;
  }

  function getCol(row: Record<string, string>, colKey: string): string {
    const aliases = REQUIRED_ALIASES[colKey] ?? OPTIONAL_ALIASES[colKey] ?? [colKey.toLowerCase()];
    const key = findHeader(row, aliases);
    return key ? (row[key] ?? "").toString().trim() : "";
  }

  function normalizeDate(d: string): string | null {
    if (!d) return null;
    const clean = d.trim();
    const parts = clean.split(/[-/]/);
    if (parts.length === 3) {
      if (parts[0].length === 4) return `${parts[0]}-${parts[1].padStart(2, "0")}-${parts[2].padStart(2, "0")}`;
      return `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
    }
    const d2 = new Date(clean);
    if (!isNaN(d2.getTime())) return d2.toISOString().split("T")[0];
    return null;
  }

  function normalizeTime(t: string): string | null {
    if (!t) return null;
    const clean = t.trim();
    const match24 = clean.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if (match24) return `${match24[1].padStart(2, "0")}:${match24[2]}:${match24[3] ? match24[3] : "00"}`;
    const match12 = clean.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/i);
    if (match12) {
      let h = parseInt(match12[1]);
      if (match12[3].toLowerCase() === "pm" && h < 12) h += 12;
      if (match12[3].toLowerCase() === "am" && h === 12) h = 0;
      return `${String(h).padStart(2, "0")}:${match12[2]}:00`;
    }
    return null;
  }

  let imported = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNum = i + 2;

    const name = getCol(row, "Name");
    const mobile = getCol(row, "Mobile Number");
    const location = getCol(row, "Location");
    const dateRaw = getCol(row, "Date");
    const timeRaw = getCol(row, "Time");
    const status = (getCol(row, "Status") || "present").toLowerCase();
    const latRaw = getCol(row, "Latitude");
    const lonRaw = getCol(row, "Longitude");

    if (!name || !mobile || !location || !dateRaw) {
      errors.push(`Row ${rowNum}: Missing required fields`);
      skipped++;
      continue;
    }

    if (!/^\d{10}$/.test(mobile)) {
      errors.push(`Row ${rowNum}: Invalid mobile number "${mobile}"`);
      skipped++;
      continue;
    }

    const date = normalizeDate(dateRaw);
    if (!date) {
      errors.push(`Row ${rowNum}: Invalid date "${dateRaw}"`);
      skipped++;
      continue;
    }

    const time = normalizeTime(timeRaw) || "09:00:00";

    const users = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.mobileNumber, mobile))
      .limit(1);

    let userId: number;

    if (users.length === 0) {
      const [newUser] = await db
        .insert(usersTable)
        .values({ fullName: name, mobileNumber: mobile, location, role: "staff" })
        .returning();
      userId = newUser.id;
    } else {
      userId = users[0].id;
    }

    const existing = await db
      .select()
      .from(attendanceTable)
      .where(and(eq(attendanceTable.userId, userId), eq(attendanceTable.date, date)))
      .limit(1);

    if (existing.length > 0) {
      errors.push(`Row ${rowNum}: Duplicate record for ${mobile} on ${date} — skipped`);
      skipped++;
      continue;
    }

    const latitude = latRaw && !isNaN(parseFloat(latRaw)) ? latRaw : "0";
    const longitude = lonRaw && !isNaN(parseFloat(lonRaw)) ? lonRaw : "0";

    await db.insert(attendanceTable).values({
      userId,
      latitude,
      longitude,
      address: location,
      date,
      time,
      status: status === "absent" ? "absent" : "present",
    });

    imported++;
  }

  res.json({
    message: `Import complete: ${imported} records added, ${skipped} skipped`,
    imported,
    skipped,
    errors: errors.slice(0, 20),
  });
});

export default router;
