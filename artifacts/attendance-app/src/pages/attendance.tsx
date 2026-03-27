import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { format } from "date-fns";
import { Layout } from "@/components/layout";
import { useAuth } from "@/hooks/use-auth";
import {
  useGetTodayAttendance,
  useMarkAttendance,
  useGetAttendanceStats,
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  MapPin,
  Clock,
  CalendarDays,
  Navigation,
  CheckCircle2,
  MapPinned,
  TrendingUp,
  CalendarCheck,
  CalendarX,
  Percent,
  UserCheck,
  AlertCircle,
} from "lucide-react";

function MetricCard({
  icon: Icon,
  label,
  value,
  color,
  suffix = "",
}: {
  icon: React.ElementType;
  label: string;
  value: number | string;
  color: string;
  suffix?: string;
}) {
  return (
    <div className={`glass-card rounded-2xl p-5 flex items-center gap-4 border-l-4 ${color}`}>
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${color.replace("border-l-", "bg-").replace("-500", "-500/15")}`}>
        <Icon className={`w-6 h-6 ${color.replace("border-l-", "text-").replace("-500", "-400")}`} />
      </div>
      <div>
        <p className="text-xs font-medium text-white/50 uppercase tracking-wider">{label}</p>
        <p className="text-2xl font-bold text-white mt-0.5">
          {value}
          {suffix && <span className="text-sm font-normal text-white/60 ml-1">{suffix}</span>}
        </p>
      </div>
    </div>
  );
}

export default function Attendance() {
  const { user, isAuthenticated, logout } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [time, setTime] = useState(new Date());
  const [isGettingLocation, setIsGettingLocation] = useState(false);

  useEffect(() => {
    if (!isAuthenticated || !user) {
      setLocation("/login");
    }
  }, [isAuthenticated, user, setLocation]);

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const { data: todayStatus, isLoading: isStatusLoading } = useGetTodayAttendance(
    { userId: user?.id ?? 0 },
    { query: { enabled: !!user?.id } }
  );

  const { data: stats, isLoading: isStatsLoading } = useGetAttendanceStats(
    { userId: user?.id ?? 0 },
    { query: { enabled: !!user?.id } }
  );

  const markMutation = useMarkAttendance();

  const handleMarkAttendance = () => {
    if (!user) return;
    setIsGettingLocation(true);

    if (!navigator.geolocation) {
      toast({
        variant: "destructive",
        title: "Geolocation not supported",
        description: "Your browser does not support location services.",
      });
      setIsGettingLocation(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        markMutation.mutate(
          {
            data: {
              userId: user.id,
              token: user.token,
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              address: "Captured via GPS",
            },
          },
          {
            onSuccess: () => {
              toast({
                title: "Attendance Marked",
                description: "Your location and time have been successfully recorded.",
              });
              queryClient.invalidateQueries({ queryKey: ["/api/attendance/today"] });
              queryClient.invalidateQueries({ queryKey: ["/api/attendance/stats"] });
              setIsGettingLocation(false);
            },
            onError: (error) => {
              toast({
                variant: "destructive",
                title: "Failed to mark attendance",
                description: error.error || "An error occurred.",
              });
              setIsGettingLocation(false);
            },
          }
        );
      },
      () => {
        toast({
          variant: "destructive",
          title: "Location Access Denied",
          description: "Please allow location access to mark your attendance.",
        });
        setIsGettingLocation(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  if (!user) return null;

  const alreadyMarked = todayStatus?.marked === true;
  const pct = stats?.attendancePercentage ?? 0;
  const pctColor = pct >= 75 ? "text-emerald-400" : pct >= 50 ? "text-yellow-400" : "text-red-400";
  const pctBg = pct >= 75 ? "bg-emerald-500" : pct >= 50 ? "bg-yellow-500" : "bg-red-500";

  return (
    <Layout>
      <div className="w-full max-w-4xl mx-auto space-y-6">

        {/* Welcome Header */}
        <div className="glass-card rounded-3xl p-6 sm:p-8 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-72 h-72 bg-primary/15 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 pointer-events-none" />
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 relative z-10">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
                  <UserCheck className="w-5 h-5 text-primary" />
                </div>
                <span className="inline-flex items-center rounded-lg bg-white/10 px-2.5 py-1 text-xs font-semibold text-white/80 ring-1 ring-inset ring-white/20 capitalize">
                  {user.role}
                </span>
              </div>
              <h1 className="text-3xl font-display font-bold text-white">
                Hello, {user.fullName.split(" ")[0]} 👋
              </h1>
              <p className="text-muted-foreground mt-1 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                {user.location}
              </p>
            </div>
            <div className="text-right">
              <div className="text-2xl font-display font-bold text-white tracking-tight flex items-center gap-2 justify-end">
                <Clock className="w-5 h-5 text-primary" />
                {format(time, "hh:mm:ss a")}
              </div>
              <div className="text-muted-foreground mt-1 flex items-center gap-1.5 justify-end text-sm">
                <CalendarDays className="w-4 h-4" />
                {format(time, "EEEE, MMMM do, yyyy")}
              </div>
              <button
                onClick={logout}
                className="mt-3 text-xs text-white/40 hover:text-white/70 transition-colors"
              >
                Logout
              </button>
            </div>
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {isStatsLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="glass-card rounded-2xl p-5 h-24 animate-pulse bg-white/5" />
            ))
          ) : (
            <>
              <MetricCard
                icon={CalendarCheck}
                label="Present Days"
                value={stats?.totalPresent ?? 0}
                color="border-l-emerald-500"
              />
              <MetricCard
                icon={CalendarX}
                label="Absent Days"
                value={stats?.totalAbsent ?? 0}
                color="border-l-red-500"
              />
              <MetricCard
                icon={CalendarDays}
                label="Working Days"
                value={stats?.totalWorkingDays ?? 0}
                color="border-l-blue-500"
              />
              <MetricCard
                icon={TrendingUp}
                label="Attendance"
                value={stats?.attendancePercentage ?? 0}
                suffix="%"
                color="border-l-purple-500"
              />
            </>
          )}
        </div>

        {/* Attendance Percentage Bar */}
        {!isStatsLoading && stats && (
          <div className="glass-card rounded-2xl p-5">
            <div className="flex justify-between items-center mb-3">
              <span className="text-sm font-medium text-white/70 flex items-center gap-1.5">
                <Percent className="w-4 h-4" /> Attendance Rate
              </span>
              <span className={`text-lg font-bold ${pctColor}`}>{pct}%</span>
            </div>
            <div className="w-full h-3 bg-white/10 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-700 ${pctBg}`}
                style={{ width: `${Math.min(pct, 100)}%` }}
              />
            </div>
            <div className="flex justify-between text-xs text-white/40 mt-2">
              <span>0%</span>
              <span className="text-yellow-400/70">75% target</span>
              <span>100%</span>
            </div>
          </div>
        )}

        {/* Today's Attendance Card */}
        <div className="glass-card rounded-3xl p-8">
          <h2 className="text-sm font-semibold text-white/50 uppercase tracking-wider mb-6 flex items-center gap-2">
            <CalendarDays className="w-4 h-4" /> Today's Attendance
          </h2>

          {isStatusLoading ? (
            <div className="flex flex-col items-center gap-4 text-white/50 py-8">
              <div className="w-10 h-10 border-4 border-white/20 border-t-primary rounded-full animate-spin" />
              <p>Checking status...</p>
            </div>
          ) : alreadyMarked ? (
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="w-20 h-20 bg-emerald-500/15 rounded-full flex items-center justify-center flex-shrink-0 ring-4 ring-emerald-500/25">
                <CheckCircle2 className="w-10 h-10 text-emerald-400" />
              </div>
              <div className="flex-1 text-center sm:text-left">
                <p className="text-xl font-bold text-white mb-1">Attendance already marked for today</p>
                <p className="text-emerald-300 font-medium flex items-center gap-1.5 justify-center sm:justify-start">
                  <Clock className="w-4 h-4" />
                  Marked at {todayStatus?.record?.time}
                </p>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-xl p-4 text-sm space-y-2 min-w-[220px]">
                <div className="flex justify-between items-center text-white/80 border-b border-white/10 pb-2">
                  <span className="text-white/50">Date</span>
                  <span className="font-medium">{todayStatus?.record?.date}</span>
                </div>
                <div className="flex justify-between items-center text-white/80">
                  <span className="text-white/50 flex items-center gap-1">
                    <MapPinned className="w-3.5 h-3.5" /> GPS
                  </span>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${todayStatus?.record?.latitude},${todayStatus?.record?.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline font-medium"
                  >
                    View Location
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-6 py-4">
              <div className="text-center">
                <div className="w-16 h-16 bg-orange-500/15 rounded-full flex items-center justify-center mx-auto mb-3 ring-4 ring-orange-500/20">
                  <AlertCircle className="w-8 h-8 text-orange-400" />
                </div>
                <p className="text-lg font-semibold text-white">Not marked yet</p>
                <p className="text-muted-foreground text-sm mt-1">
                  Mark your attendance to record today's presence with your live location.
                </p>
              </div>

              <button
                onClick={handleMarkAttendance}
                disabled={isGettingLocation || markMutation.isPending}
                className="group relative w-full max-w-sm h-16 rounded-2xl overflow-hidden shadow-2xl shadow-primary/25 transition-all duration-300 hover:scale-[1.02] active:scale-95 disabled:opacity-50 disabled:scale-100 disabled:cursor-not-allowed"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-primary via-indigo-500 to-primary" />
                <div className="absolute inset-[2px] bg-background rounded-[14px] flex items-center justify-center transition-colors group-hover:bg-background/80">
                  {isGettingLocation || markMutation.isPending ? (
                    <div className="flex items-center gap-3 text-white font-bold text-lg">
                      <div className="w-5 h-5 border-4 border-white/30 border-t-white rounded-full animate-spin" />
                      Capturing Location...
                    </div>
                  ) : (
                    <span className="text-white font-bold text-xl tracking-wide flex items-center gap-3">
                      <Navigation className="w-5 h-5 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
                      Mark Attendance
                    </span>
                  )}
                </div>
              </button>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
