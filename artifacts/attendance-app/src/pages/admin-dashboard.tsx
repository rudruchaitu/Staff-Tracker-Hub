import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Layout } from "@/components/layout";
import { useAuth } from "@/hooks/use-auth";
import { 
  useGetAdminStats, 
  useGetAdminAttendance, 
  useGetLocations,
  exportAttendance 
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { 
  Users, CheckSquare, Database, Filter, Download, FileSpreadsheet, 
  MapPin, Calendar, Clock, RefreshCw, Navigation, FileText
} from "lucide-react";

export default function AdminDashboard() {
  const { user, isAuthenticated, isAdmin } = useAuth();
  const [locationPath, setLocationPath] = useLocation();
  const { toast } = useToast();

  const [location, setLocation] = useState<string>("");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [timeFrom, setTimeFrom] = useState<string>("");
  const [timeTo, setTimeTo] = useState<string>("");

  useEffect(() => {
    if (!isAuthenticated || !user) {
      setLocationPath("/admin/login");
    } else if (!isAdmin) {
      setLocationPath("/attendance");
    }
  }, [isAuthenticated, user, isAdmin, setLocationPath]);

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

  const { data: locationsData } = useGetLocations(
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
  };

  const handleExport = async (format: "csv" | "xlsx") => {
    if (!user) return;
    try {
      const response = await exportAttendance({
        format,
        adminToken: user.token,
        ...(location && { location }),
        ...(dateFrom && { dateFrom }),
        ...(dateTo && { dateTo }),
      });
      
      const blob = new Blob([response]);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `attendance_export_${new Date().toISOString().slice(0,10)}.${format}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      
      toast({
        title: "Export Successful",
        description: `Your ${format.toUpperCase()} file has been downloaded.`,
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Export Failed",
        description: "Could not generate export file.",
      });
    }
  };

  if (!user || !isAdmin) return null;

  return (
    <Layout>
      <div className="w-full space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-white tracking-tight">Admin Dashboard</h1>
            <p className="text-muted-foreground mt-1">Overview and management of staff attendance.</p>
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
          </div>
        </div>

        {/* Stats Row */}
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
              <p className="text-sm font-medium text-white/60">Total Records</p>
              <p className="text-3xl font-bold text-white mt-1">{stats?.allRecords ?? 0}</p>
            </div>
          </div>
        </div>

        {/* Filters and Actions */}
        <div className="glass-card rounded-2xl p-6">
          <div className="flex flex-col lg:flex-row gap-6 justify-between">
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4">
              <div className="space-y-1.5 md:col-span-1">
                <label className="text-xs font-medium text-white/60 flex items-center gap-1"><MapPin className="w-3 h-3"/> Location</label>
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
                <label className="text-xs font-medium text-white/60 flex items-center gap-1"><Calendar className="w-3 h-3"/> Date From</label>
                <input 
                  type="date" 
                  value={dateFrom} 
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:border-primary/50 outline-none [color-scheme:dark]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-white/60 flex items-center gap-1"><Calendar className="w-3 h-3"/> Date To</label>
                <input 
                  type="date" 
                  value={dateTo} 
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:border-primary/50 outline-none [color-scheme:dark]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-white/60 flex items-center gap-1"><Clock className="w-3 h-3"/> Time From</label>
                <input 
                  type="time" 
                  value={timeFrom} 
                  onChange={(e) => setTimeFrom(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:border-primary/50 outline-none [color-scheme:dark]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-white/60 flex items-center gap-1"><Clock className="w-3 h-3"/> Time To</label>
                <input 
                  type="time" 
                  value={timeTo} 
                  onChange={(e) => setTimeTo(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:border-primary/50 outline-none [color-scheme:dark]"
                />
              </div>
            </div>

            <div className="flex items-end gap-3 lg:border-l lg:border-white/10 lg:pl-6">
              <button 
                onClick={() => handleExport("csv")}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/30 rounded-lg text-sm font-medium transition-colors"
              >
                <FileText className="w-4 h-4" />
                CSV
              </button>
              <button 
                onClick={() => handleExport("xlsx")}
                className="flex items-center gap-2 px-4 py-2 bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 border border-blue-500/30 rounded-lg text-sm font-medium transition-colors"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Excel
              </button>
            </div>
          </div>
        </div>

        {/* Data Table */}
        <div className="glass-card rounded-2xl overflow-hidden flex flex-col">
          <div className="p-4 border-b border-white/10 bg-white/5 flex justify-between items-center">
            <h3 className="font-semibold text-white flex items-center gap-2">
              <Filter className="w-4 h-4 text-primary" />
              Attendance Records ({attendanceData?.total ?? 0})
            </h3>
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
                        <div className="w-8 h-8 border-2 border-white/20 border-t-primary rounded-full animate-spin"></div>
                        Loading records...
                      </div>
                    </td>
                  </tr>
                ) : attendanceData?.records.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center text-white/50">
                      No records found matching your filters.
                    </td>
                  </tr>
                ) : (
                  attendanceData?.records.map((record, idx) => (
                    <tr key={record.id} className="hover:bg-white/5 transition-colors">
                      <td className="px-4 py-4 text-white/50 text-sm">{idx + 1}</td>
                      <td className="px-4 py-4 font-medium text-white">{record.fullName}</td>
                      <td className="px-4 py-4 text-white/80 font-mono text-sm">{record.mobileNumber}</td>
                      <td className="px-4 py-4">
                        <span className="inline-flex items-center gap-1.5 text-white/90 text-sm">
                          <MapPin className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                          {record.location}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <a 
                          href={`https://www.google.com/maps/search/?api=1&query=${record.latitude},${record.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-primary hover:text-primary/80 font-medium text-sm transition-colors"
                          title={`${record.latitude}, ${record.longitude}`}
                        >
                          <Navigation className="w-3.5 h-3.5" />
                          View Location
                        </a>
                      </td>
                      <td className="px-4 py-4 text-white/80 text-sm">{record.date}</td>
                      <td className="px-4 py-4 text-white/80 text-sm">{record.time}</td>
                      <td className="px-4 py-4">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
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
