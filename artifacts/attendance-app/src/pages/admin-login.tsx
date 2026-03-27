import { Link, useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Layout } from "@/components/layout";
import { useAdminLogin } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { User, Lock, ArrowRight, Loader2, ShieldAlert } from "lucide-react";

const adminLoginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

type AdminLoginFormValues = z.infer<typeof adminLoginSchema>;

export default function AdminLogin() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { login } = useAuth();

  const form = useForm<AdminLoginFormValues>({
    resolver: zodResolver(adminLoginSchema),
    defaultValues: { username: "", password: "" },
  });

  const loginMutation = useAdminLogin();

  const onSubmit = (data: AdminLoginFormValues) => {
    loginMutation.mutate(
      { data },
      {
        onSuccess: (res) => {
          login({ ...res.user, token: res.token });
          toast({
            title: "Admin Authenticated",
            description: "Welcome to the management dashboard.",
          });
          setLocation("/admin");
        },
        onError: (error) => {
          toast({
            variant: "destructive",
            title: "Access Denied",
            description: error.error || "Invalid administrator credentials",
          });
        },
      }
    );
  };

  return (
    <Layout showNav={false}>
      <div className="w-full max-w-md mx-auto">
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 flex items-center justify-center shadow-lg shadow-rose-500/25 mx-auto mb-6">
            <ShieldAlert className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-display font-bold text-white mb-2">Admin Portal</h1>
          <p className="text-muted-foreground">Authorized personnel only</p>
        </div>

        <div className="glass-card rounded-3xl p-6 sm:p-8 border-rose-500/20 shadow-rose-500/5">
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
            <div className="space-y-2">
              <label className="text-sm font-medium text-white/80">Username</label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
                <input
                  {...form.register("username")}
                  className="w-full pl-11 pr-4 py-3 rounded-xl glass-input focus:border-rose-500/50 focus:ring-rose-500/30 outline-none"
                  placeholder="admin"
                />
              </div>
              {form.formState.errors.username && (
                <p className="text-xs text-destructive mt-1">{form.formState.errors.username.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-white/80">Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
                <input
                  type="password"
                  {...form.register("password")}
                  className="w-full pl-11 pr-4 py-3 rounded-xl glass-input focus:border-rose-500/50 focus:ring-rose-500/30 outline-none"
                  placeholder="••••••••"
                />
              </div>
              {form.formState.errors.password && (
                <p className="text-xs text-destructive mt-1">{form.formState.errors.password.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={loginMutation.isPending}
              className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-rose-500 to-red-600 hover:from-rose-500/90 hover:to-red-500 text-white font-semibold py-3.5 px-4 rounded-xl shadow-lg shadow-rose-500/25 transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed mt-4"
            >
              {loginMutation.isPending ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Authenticating...
                </>
              ) : (
                <>
                  Secure Login
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-white/10 text-center text-sm text-muted-foreground">
            Return to {" "}
            <Link href="/login" className="text-rose-400 hover:text-rose-300 font-medium transition-colors">
              Staff Portal
            </Link>
          </div>
        </div>
      </div>
    </Layout>
  );
}
