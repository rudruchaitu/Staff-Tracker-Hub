import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Layout } from "@/components/layout";
import { useSignup } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { MapPin, User, Phone, Briefcase, ArrowRight, Loader2 } from "lucide-react";

const signupSchema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters"),
  mobileNumber: z.string().regex(/^\d{10}$/, "Mobile number must be exactly 10 digits"),
  location: z.string().min(2, "Location is required"),
  role: z.enum(["staff", "manager"]),
});

type SignupFormValues = z.infer<typeof signupSchema>;

export default function Signup() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const form = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      fullName: "",
      mobileNumber: "",
      location: "",
      role: "staff",
    },
  });

  const signupMutation = useSignup();

  const onSubmit = (data: SignupFormValues) => {
    signupMutation.mutate(
      { data },
      {
        onSuccess: () => {
          toast({
            title: "Registration successful!",
            description: "You can now log in with your credentials.",
          });
          setLocation("/login");
        },
        onError: (error) => {
          toast({
            variant: "destructive",
            title: "Registration failed",
            description: error.error || "An error occurred during registration",
          });
        },
      }
    );
  };

  return (
    <Layout showNav={false}>
      <div className="w-full max-w-md mx-auto">
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-indigo-600 flex items-center justify-center shadow-lg shadow-primary/25 mx-auto mb-6">
            <MapPin className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-display font-bold text-white mb-2">Create Account</h1>
          <p className="text-muted-foreground">Join GeoAttend to manage your daily attendance.</p>
        </div>

        <div className="glass-card rounded-3xl p-6 sm:p-8">
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
            <div className="space-y-2">
              <label className="text-sm font-medium text-white/80">Full Name</label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
                <input
                  {...form.register("fullName")}
                  className="w-full pl-11 pr-4 py-3 rounded-xl glass-input outline-none"
                  placeholder="John Doe"
                />
              </div>
              {form.formState.errors.fullName && (
                <p className="text-xs text-destructive mt-1">{form.formState.errors.fullName.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-white/80">Mobile Number</label>
              <div className="relative">
                <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
                <input
                  {...form.register("mobileNumber")}
                  className="w-full pl-11 pr-4 py-3 rounded-xl glass-input outline-none"
                  placeholder="9876543210"
                  maxLength={10}
                />
              </div>
              {form.formState.errors.mobileNumber && (
                <p className="text-xs text-destructive mt-1">{form.formState.errors.mobileNumber.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-white/80">Work Location</label>
              <div className="relative">
                <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
                <input
                  {...form.register("location")}
                  className="w-full pl-11 pr-4 py-3 rounded-xl glass-input outline-none"
                  placeholder="New York Office"
                />
              </div>
              {form.formState.errors.location && (
                <p className="text-xs text-destructive mt-1">{form.formState.errors.location.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-white/80">Role</label>
              <div className="relative">
                <Briefcase className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
                <select
                  {...form.register("role")}
                  className="w-full pl-11 pr-10 py-3 rounded-xl glass-input outline-none appearance-none"
                >
                  <option value="staff" className="bg-secondary text-white">Staff Member</option>
                  <option value="manager" className="bg-secondary text-white">Manager</option>
                </select>
              </div>
              {form.formState.errors.role && (
                <p className="text-xs text-destructive mt-1">{form.formState.errors.role.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={signupMutation.isPending}
              className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-primary to-indigo-600 hover:from-primary/90 hover:to-indigo-500 text-white font-semibold py-3.5 px-4 rounded-xl shadow-lg shadow-primary/25 transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed mt-4"
            >
              {signupMutation.isPending ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Creating Account...
                </>
              ) : (
                <>
                  Complete Registration
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </form>

          <div className="mt-8 text-center text-sm text-muted-foreground">
            Already registered?{" "}
            <Link href="/login" className="text-primary hover:text-primary-foreground font-medium transition-colors">
              Log in securely
            </Link>
          </div>
        </div>
      </div>
    </Layout>
  );
}
