import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { motion } from "framer-motion";
import { LogOut, MapPin, LayoutDashboard, UserCircle } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";

interface LayoutProps {
  children: ReactNode;
  showNav?: boolean;
}

export function Layout({ children, showNav = true }: LayoutProps) {
  const { user, logout, isAdmin } = useAuth();
  const [location] = useLocation();

  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden">
      {/* Background image overlay */}
      <div className="absolute inset-0 z-[-1] opacity-40 mix-blend-screen pointer-events-none">
        <img 
          src={`${import.meta.env.BASE_URL}images/hero-bg.png`} 
          alt="Background mesh" 
          className="w-full h-full object-cover"
        />
      </div>

      {showNav && user && (
        <header className="sticky top-0 z-50 w-full border-b border-white/10 bg-background/50 backdrop-blur-xl">
          <div className="container mx-auto px-4 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-indigo-600 flex items-center justify-center shadow-lg shadow-primary/20">
                <MapPin className="w-5 h-5 text-white" />
              </div>
              <span className="font-display font-bold text-xl text-white tracking-tight">GeoAttend</span>
            </div>

            <nav className="hidden md:flex items-center gap-6">
              {!isAdmin && (
                <Link 
                  href="/attendance" 
                  className={`text-sm font-medium transition-colors ${location === '/attendance' ? 'text-primary' : 'text-muted-foreground hover:text-white'}`}
                >
                  My Attendance
                </Link>
              )}
              {isAdmin && (
                <Link 
                  href="/admin" 
                  className={`text-sm font-medium transition-colors ${location === '/admin' ? 'text-primary' : 'text-muted-foreground hover:text-white'}`}
                >
                  Admin Portal
                </Link>
              )}
            </nav>

            <div className="flex items-center gap-4">
              <div className="hidden sm:flex items-center gap-3 px-4 py-1.5 rounded-full bg-white/5 border border-white/10">
                <UserCircle className="w-5 h-5 text-primary" />
                <span className="text-sm font-medium text-white">{user.fullName}</span>
              </div>
              <button 
                onClick={logout}
                className="p-2 rounded-lg text-muted-foreground hover:bg-white/10 hover:text-white transition-colors"
                title="Logout"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </header>
      )}

      <main className="flex-1 flex flex-col items-center justify-center p-4 md:p-8 relative z-10">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="w-full max-w-7xl mx-auto"
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
}
