import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { Layout } from "@/components/layout";
import { useAuth } from "@/hooks/use-auth";
import {
  useGetAdminStats,
  useGetAdminAttendance,
  useGetLocations,
  exportAttendance,
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  Users,
  CheckSquare,
  Database,
  Filter,
  Download,
  FileSpreadsheet,
  MapPin,
  Calendar,
  Clock,
  RefreshCw,
  Navigation,
  FileText,
  Upload,
  ChevronDown,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileUp,
  Loader2,
} from "lucide-react";

interface ImportResult {
  message: string;
  imported: number;
  skipped: number;
  errors: string[];
}

export default function AdminDashboard() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const [locationPath, setLocationPath] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [location, setLocation] = useState<string>("");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [timeFrom, setTimeFrom] = useState<string>("");
  const [timeTo, setTimeTo] = useState<string>("");

  const [exportOpen, setExportOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const exportDropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isAuthenticated || !user) {
      setLocationPath("/admin/login");
    } else if (!isAdmin) {
      setLocationPath("/attendance");
    }
  }, [isAuthenticated, user, isAdmin, setLocationPath]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (exportDropRef.current && !exportDropRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const queryParams = {
    adminToken: user?.token ?? "",
    ...(location && { location }),
    ...(dateFrom && { dateFrom }),
    ...(dateTo && { dateTo }),
    ...(timeFrom && { timeFrom }),
    ...(timeTo && { timeTo }),
  };

  const { data: stats, refetch: refetchStats } = useGetAdminStats(
    { adminToken: user?.token ?? "" },
    { query: { enabled: !!user?.token && isAdmin } }
  );

  const { data: locationsData, refetch: refetchLocations } = useGetLocations(
    { adminToken: user?.token ?? "" },
    { query: { enabled: !!user?.token && isAdmin } }
  );

  const { data: attendanceData, isLoading, refetch: refetchTable, isFetching } = useGetAdminAttendance(
    queryParams,
    { query: { enabled: !!user?.token && isAdmin } }
  );

  const handleRefresh = () => {
    refetchStats();
    refetchTable();
    refetchLocations();
  };

  const handleExport = async (format: "csv" | "xlsx") => {
    if (!user) return;
    setExportOpen(false);
    setIsExporting(true);
    try {
      const mimeType = format === "csv"
        ? "text/csv"
        : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

      const response = await exportAttendance({
        format,
        adminToken: user.token,
        ...(location && { location }),
        ...(dateFrom && { dateFrom }),
        ...(dateTo && { dateTo }),
      });

      const blob = new Blob([response as unknown as BlobPart], { type: mimeType });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `attendance_${new Date().toISOString().slice(0, 10)}.${format}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      toast({
        title: "Export Successful",
        description: `Attendance data downloaded as ${format.toUpperCase()}.`,
      });
    } catch {
      toast({
        variant: "destructive",
        title: "Export Failed",
        description: "Could not generate export file. Please try again.",
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleImportClick = () => {
    setImportResult(null);
    setImportError(null);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    const ext = file.name.split(".").pop()?.toLowerCase();
    if (!["csv", "xlsx", "xls"].includes(ext ?? "")) {
      setImportError("Invalid file format. Please upload correct CSV/Excel file.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setIsImporting(true);
    setImportResult(null);
    setImportError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(`/api/admin/import?adminToken=${encodeURIComponent(user.token)}`, {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        setImportError(data.error || "Import failed. Please check your file.");
      } else {
        setImportResult(data);
        queryClient.invalidateQueries({ queryKey: ["/api/admin/attendance"] });
        queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
        queryClient.invalidateQueries({ queryKey: ["/api/admin/locations"] });
        refetchTable();
        refetchStats();
        refetchLocations();
      }
    } catch {
      setImportError("Network error. Please try again.");
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDownloadTemplate = () => {
    const csv = "Name,Mobile Number,Location,Date,Time,Status\nJohn Doe,9876543210,Hyderabad,2026-03-27,09:00,present\n";
    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "attendance_import_template.csv");
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  };

  if (!user || !isAdmin) return null;

  return (
    <Layout>
      <div className="w-full space-y-6">

        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-white tracking-tight">Admin Dashboard</h1>
            <p className="text-muted-foreground mt-1">Monitor and manage staff attendance records.</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handleRefresh}
              disabled={isFetching}
              className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-white font-medium transition-all"
            >
              <RefreshCw className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <button
              onClick={logout}
              className="text-sm text-white/50 hover:text-white transition-colors px-3 py-2"
            >
              Logout
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="glass-card rounded-2xl p-6 flex items-center gap-4 border-l-4 border-l-blue-500">
            <div className="w-12 h-12 rounded-xl bg-blue-500/20 flex items-center justify-center">
              <Users className="w-6 h-6 text-blue-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-white/60">Total Staff</p>
              <p className="text-3xl font-bold text-white mt-1">{stats?.totalStaff ?? 0}</p>
            </div>
          </div>
          <div className="glass-card rounded-2xl p-6 flex items-center gap-4 border-l-4 border-l-emerald-500">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/20 flex items-center justify-center">
              <CheckSquare className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-white/60">Today's Records</p>
              <p className="text-3xl font-bold text-white mt-1">{stats?.todayRecords ?? 0}</p>
            </div>
          </div>
          <div className="glass-card rounded-2xl p-6 flex items-center gap-4 border-l-4 border-l-purple-500">
            <div className="w-12 h-12 rounded-xl bg-purple-500/20 flex items-center justify-center">
              <Database className="w-6 h-6 text-purple-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-white/60">All Records</p>
              <p className="text-3xl font-bold text-white mt-1">{stats?.allRecords ?? 0}</p>
            </div>
          </div>
        </div>

        {/* Import Result Banner */}
        {importResult && (
          <div className="glass-card rounded-2xl p-5 border border-emerald-500/30 bg-emerald-500/5">
            <div className="flex items-start gap-4">
              <CheckCircle2 className="w-6 h-6 text-emerald-400 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-semibold text-white">{importResult.message}</p>
                <div className="flex gap-4 mt-1.5 text-sm">
                  <span className="text-emerald-400">✓ {importResult.imported} imported</span>
                  {importResult.skipped > 0 && (
                    <span className="text-yellow-400">⚠ {importResult.skipped} skipped</span>
                  )}
                </div>
                {importResult.errors.length > 0 && (
                  <details className="mt-3">
                    <summary className="text-sm text-yellow-400/80 cursor-pointer hover:text-yellow-400">
                      View {importResult.errors.length} skipped row details
                    </summary>
                    <ul className="mt-2 space-y-1 text-xs text-white/60 max-h-32 overflow-y-auto">
                      {importResult.errors.map((err, i) => <li key={i}>• {err}</li>)}
                    </ul>
                  </details>
                )}
              </div>
              <button onClick={() => setImportResult(null)} className="text-white/40 hover:text-white">✕</button>
            </div>
          </div>
        )}

        {importError && (
          <div className="glass-card rounded-2xl p-5 border border-red-500/30 bg-red-500/5">
            <div className="flex items-center gap-3">
              <XCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
              <p className="text-white/90 text-sm">{importError}</p>
              <button onClick={() => setImportError(null)} className="ml-auto text-white/40 hover:text-white">✕</button>
            </div>
          </div>
        )}

        {/* Filters + Actions */}
        <div className="glass-card rounded-2xl p-6">
          <div className="flex flex-col xl:flex-row gap-6 justify-between">
            {/* Filters */}
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-white/60 flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> Location
                </label>
                <select
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:border-primary/50 outline-none appearance-none"
                >
                  <option value="" className="bg-secondary">All Locations</option>
                  {locationsData?.locations?.map((loc) => (
                    <option key={loc} value={loc} className="bg-secondary">{loc}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-white/60 flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> Date From
                </label>
                <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:border-primary/50 outline-none [color-scheme:dark]" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-white/60 flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> Date To
                </label>
                <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:border-primary/50 outline-none [color-scheme:dark]" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-white/60 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Time From
                </label>
                <input type="time" value={timeFrom} onChange={(e) => setTimeFrom(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:border-primary/50 outline-none [color-scheme:dark]" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-white/60 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Time To
                </label>
                <input type="time" value={timeTo} onChange={(e) => setTimeTo(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:border-primary/50 outline-none [color-scheme:dark]" />
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-end gap-3 xl:border-l xl:border-white/10 xl:pl-6">

              {/* Export Data Dropdown */}
              <div className="relative" ref={exportDropRef}>
                <button
                  onClick={() => setExportOpen((v) => !v)}
                  disabled={isExporting}
                  className="flex items-center gap-2.5 px-6 py-3 bg-gradient-to-r from-primary to-indigo-500 hover:from-primary/90 hover:to-indigo-400 text-white rounded-xl text-base font-bold transition-all shadow-xl shadow-primary/30 disabled:opacity-50 min-w-[160px] justify-center"
                >
                  {isExporting ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Download className="w-5 h-5" />
                  )}
                  Export Data
                  <ChevronDown className={`w-4 h-4 transition-transform ml-1 ${exportOpen ? "rotate-180" : ""}`} />
                </button>

                {exportOpen && (
                  <div className="absolute right-0 top-full mt-2 w-64 glass-card rounded-2xl border border-white/15 shadow-2xl z-50 overflow-hidden">
                    <div className="p-2">
                      <p className="text-xs font-semibold text-white/40 uppercase tracking-wider px-3 py-2">Choose format</p>
                      <button
                        onClick={() => handleExport("csv")}
                        className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl hover:bg-white/10 transition-colors text-left group"
                      >
                        <div className="w-10 h-10 rounded-xl bg-emerald-500/20 group-hover:bg-emerald-500/30 flex items-center justify-center flex-shrink-0 transition-colors">
                          <FileText className="w-5 h-5 text-emerald-400" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-white">Export as CSV</p>
                          <p className="text-xs text-white/50 mt-0.5">Comma-separated values (.csv)</p>
                        </div>
                      </button>
                      <button
                        onClick={() => handleExport("xlsx")}
                        className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl hover:bg-white/10 transition-colors text-left group"
                      >
                        <div className="w-10 h-10 rounded-xl bg-blue-500/20 group-hover:bg-blue-500/30 flex items-center justify-center flex-shrink-0 transition-colors">
                          <FileSpreadsheet className="w-5 h-5 text-blue-400" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-white">Export as Excel</p>
                          <p className="text-xs text-white/50 mt-0.5">Excel spreadsheet (.xlsx)</p>
                        </div>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Import Button */}
              <div className="relative">
                <input
                  type="file"
                  ref={fileInputRef}
                  accept=".csv,.xlsx,.xls"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  onClick={handleImportClick}
                  disabled={isImporting}
                  className="flex items-center gap-2.5 px-6 py-3 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-xl text-base font-bold transition-all disabled:opacity-50 min-w-[140px] justify-center"
                >
                  {isImporting ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Importing...
                    </>
                  ) : (
                    <>
                      <Upload className="w-5 h-5" />
                      Import
                    </>
                  )}
                </button>
              </div>

              {/* Template Download */}
              <button
                onClick={handleDownloadTemplate}
                title="Download CSV template"
                className="flex items-center gap-1.5 px-4 py-3 text-white/50 hover:text-white/80 border border-white/10 hover:border-white/20 rounded-xl text-sm font-medium transition-colors"
              >
                <FileUp className="w-4 h-4" />
                Template
              </button>
            </div>
          </div>

          {/* Import hint */}
          <div className="mt-4 pt-4 border-t border-white/5">
            <p className="text-xs text-white/40 flex items-center gap-1.5">
              <AlertTriangle className="w-3 h-3" />
              Import requires columns: <span className="text-white/60 font-mono">Name, Mobile Number, Location, Date, Time, Status</span>
              &nbsp;— Download the template for reference.
            </p>
          </div>
        </div>

        {/* Data Table */}
        <div className="glass-card rounded-2xl overflow-hidden flex flex-col">
          <div className="p-4 border-b border-white/10 bg-white/5 flex justify-between items-center">
            <h3 className="font-semibold text-white flex items-center gap-2">
              <Filter className="w-4 h-4 text-primary" />
              Attendance Records
              <span className="text-sm font-normal text-white/50">({attendanceData?.total ?? 0})</span>
            </h3>
            {isImporting && (
              <div className="flex items-center gap-2 text-sm text-white/60">
                <Loader2 className="w-4 h-4 animate-spin" />
                Processing import...
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-black/20 text-white/60 uppercase font-medium text-xs tracking-wider">
                <tr>
                  <th className="px-4 py-4">#</th>
                  <th className="px-4 py-4">Employee Name</th>
                  <th className="px-4 py-4">Mobile Number</th>
                  <th className="px-4 py-4">Location Name</th>
                  <th className="px-4 py-4">GPS</th>
                  <th className="px-4 py-4">Date</th>
                  <th className="px-4 py-4">Time</th>
                  <th className="px-4 py-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {isLoading ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center text-white/50">
                      <div className="flex flex-col items-center justify-center gap-3">
                        <div className="w-8 h-8 border-2 border-white/20 border-t-primary rounded-full animate-spin" />
                        Loading records...
                      </div>
                    </td>
                  </tr>
                ) : attendanceData?.records.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-16 text-center">
                      <div className="flex flex-col items-center gap-3 text-white/40">
                        <Database className="w-10 h-10 opacity-30" />
                        <p>No records found matching your filters.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  attendanceData?.records.map((record, idx) => (
                    <tr key={record.id} className="hover:bg-white/5 transition-colors">
                      <td className="px-4 py-3.5 text-white/50 text-sm">{idx + 1}</td>
                      <td className="px-4 py-3.5 font-medium text-white">{record.fullName}</td>
                      <td className="px-4 py-3.5 text-white/80 font-mono text-sm">{record.mobileNumber}</td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1.5 text-white/90 text-sm">
                          <MapPin className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                          {record.location}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        {record.latitude !== 0 ? (
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${record.latitude},${record.longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-primary hover:text-primary/80 font-medium text-sm transition-colors"
                          >
                            <Navigation className="w-3.5 h-3.5" />
                            View Location
                          </a>
                        ) : (
                          <span className="text-white/30 text-sm">Imported</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-white/80 text-sm">{record.date}</td>
                      <td className="px-4 py-3.5 text-white/80 text-sm">{record.time}</td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                          record.status === "present"
                            ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                            : "bg-red-500/10 text-red-400 border-red-500/20"
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${record.status === "present" ? "bg-emerald-400" : "bg-red-400"}`} />
                          {record.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Layout>
  );
}
