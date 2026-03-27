import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { format } from "date-fns";
import { Layout } from "@/components/layout";
import { useAuth } from "@/hooks/use-auth";
import { useGetTodayAttendance, useMarkAttendance } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { MapPin, Clock, CalendarDays, Navigation, CheckCircle2, MapPinned } from "lucide-react";

export default function Attendance() {
  const { user, isAuthenticated } = useAuth();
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
      (error) => {
        console.error("Location error:", error);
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

  return (
    <Layout>
      <div className="w-full max-w-3xl mx-auto space-y-8">
        {/* Welcome Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 glass-card rounded-3xl p-6 sm:p-8 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3"></div>
          
          <div className="z-10">
            <h1 className="text-3xl font-display font-bold text-white">Hello, {user.fullName.split(' ')[0]}</h1>
            <p className="text-muted-foreground mt-1 flex items-center gap-2">
              <span className="inline-flex items-center rounded-md bg-white/10 px-2 py-1 text-xs font-medium text-white/80 ring-1 ring-inset ring-white/20 capitalize">
                {user.role}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {user.location}</span>
            </p>
          </div>
          
          <div className="z-10 text-right sm:text-right">
            <div className="text-3xl font-display font-bold text-white tracking-tight flex items-center gap-2 sm:justify-end">
              <Clock className="w-6 h-6 text-primary" />
              {format(time, "hh:mm:ss a")}
            </div>
            <div className="text-muted-foreground mt-1 flex items-center gap-2 sm:justify-end">
              <CalendarDays className="w-4 h-4" />
              {format(time, "EEEE, MMMM do, yyyy")}
            </div>
          </div>
        </div>

        {/* Action Card */}
        <div className="glass-card rounded-3xl p-8 text-center flex flex-col items-center justify-center min-h-[360px]">
          {isStatusLoading ? (
            <div className="flex flex-col items-center gap-4 text-white/50">
              <div className="w-12 h-12 border-4 border-white/20 border-t-primary rounded-full animate-spin"></div>
              <p>Checking status...</p>
            </div>
          ) : todayStatus?.marked ? (
            <div className="space-y-6 animate-in fade-in zoom-in duration-500">
              <div className="w-24 h-24 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto ring-4 ring-emerald-500/30">
                <CheckCircle2 className="w-12 h-12 text-emerald-400" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-white mb-2">You're all set!</h2>
                <p className="text-lg text-emerald-300 font-medium">Attendance marked for today</p>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-2xl p-4 inline-block text-left text-sm space-y-2 min-w-[280px]">
                <div className="flex justify-between items-center text-white/80 border-b border-white/10 pb-2">
                  <span className="text-white/50">Time</span>
                  <span className="font-medium">{todayStatus.record?.time}</span>
                </div>
                <div className="flex justify-between items-center text-white/80 pt-1">
                  <span className="text-white/50 flex items-center gap-1"><MapPinned className="w-3 h-3" /> Location</span>
                  <span className="font-medium max-w-[160px] truncate" title={todayStatus.record?.address || `${todayStatus.record?.latitude}, ${todayStatus.record?.longitude}`}>
                    {todayStatus.record?.address || "GPS Captured"}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-8 max-w-md mx-auto w-full animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div>
                <div className="w-20 h-20 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-6 ring-4 ring-primary/30">
                  <Navigation className="w-10 h-10 text-primary -ml-1 mt-1" />
                </div>
                <h2 className="text-2xl font-bold text-white mb-2">Ready to start?</h2>
                <p className="text-muted-foreground">Click the button below to mark your attendance using your live location.</p>
              </div>
              
              <button
                onClick={handleMarkAttendance}
                disabled={isGettingLocation || markMutation.isPending}
                className="group relative w-full h-20 rounded-2xl overflow-hidden shadow-2xl shadow-primary/30 transition-all duration-300 hover:scale-[1.02] active:scale-95 disabled:opacity-50 disabled:scale-100 disabled:cursor-not-allowed"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-primary via-indigo-500 to-primary background-animate"></div>
                <div className="absolute inset-[2px] bg-background rounded-[14px] flex items-center justify-center transition-colors group-hover:bg-background/80">
                  {isGettingLocation || markMutation.isPending ? (
                    <div className="flex items-center gap-3 text-white font-bold text-xl">
                      <div className="w-6 h-6 border-4 border-white/30 border-t-white rounded-full animate-spin"></div>
                      Capturing Location...
                    </div>
                  ) : (
                    <span className="text-white font-bold text-2xl tracking-wide flex items-center gap-3">
                      Mark Attendance
                      <Navigation className="w-6 h-6 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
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
