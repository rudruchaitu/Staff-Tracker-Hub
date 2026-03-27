import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Layout } from "@/components/layout";
import { useRequestOtp, useVerifyOtp } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { User, Phone, KeyRound, ArrowRight, Loader2, ShieldCheck } from "lucide-react";

const requestOtpSchema = z.object({
  fullName: z.string().min(2, "Full name is required"),
  mobileNumber: z.string().regex(/^\d{10}$/, "Mobile number must be exactly 10 digits"),
});

const verifyOtpSchema = z.object({
  otp: z.string().length(6, "OTP must be 6 digits"),
});

type RequestOtpFormValues = z.infer<typeof requestOtpSchema>;
type VerifyOtpFormValues = z.infer<typeof verifyOtpSchema>;

export default function Login() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { login } = useAuth();
  const [step, setStep] = useState<"request" | "verify">("request");
  const [mobileNumber, setMobileNumber] = useState("");

  const requestForm = useForm<RequestOtpFormValues>({
    resolver: zodResolver(requestOtpSchema),
    defaultValues: { fullName: "", mobileNumber: "" },
  });

  const verifyForm = useForm<VerifyOtpFormValues>({
    resolver: zodResolver(verifyOtpSchema),
    defaultValues: { otp: "" },
  });

  const requestMutation = useRequestOtp();
  const verifyMutation = useVerifyOtp();

  const onRequestSubmit = (data: RequestOtpFormValues) => {
    requestMutation.mutate(
      { data },
      {
        onSuccess: (res) => {
          setMobileNumber(data.mobileNumber);
          setStep("verify");
          // Display OTP for demo purposes
          toast({
            title: "OTP Sent successfully",
            description: `Demo OTP: ${res.otp}`,
            duration: 10000,
          });
          // Pre-fill for convenience in demo
          verifyForm.setValue("otp", res.otp);
        },
        onError: (error) => {
          toast({
            variant: "destructive",
            title: "Authentication failed",
            description: error.error || "Could not request OTP",
          });
        },
      }
    );
  };

  const onVerifySubmit = (data: VerifyOtpFormValues) => {
    verifyMutation.mutate(
      { data: { mobileNumber, otp: data.otp } },
      {
        onSuccess: (res) => {
          login({ ...res.user, token: res.token });
          toast({
            title: "Welcome back!",
            description: "Successfully logged in.",
          });
          setLocation("/attendance");
        },
        onError: (error) => {
          toast({
            variant: "destructive",
            title: "Verification failed",
            description: error.error || "Invalid OTP",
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
            <ShieldCheck className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-display font-bold text-white mb-2">Staff Portal</h1>
          <p className="text-muted-foreground">Secure passwordless login</p>
        </div>

        <div className="glass-card rounded-3xl p-6 sm:p-8">
          {step === "request" ? (
            <form onSubmit={requestForm.handleSubmit(onRequestSubmit)} className="space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-medium text-white/80">Full Name</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
                  <input
                    {...requestForm.register("fullName")}
                    className="w-full pl-11 pr-4 py-3 rounded-xl glass-input outline-none"
                    placeholder="John Doe"
                  />
                </div>
                {requestForm.formState.errors.fullName && (
                  <p className="text-xs text-destructive mt-1">{requestForm.formState.errors.fullName.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-white/80">Mobile Number</label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
                  <input
                    {...requestForm.register("mobileNumber")}
                    className="w-full pl-11 pr-4 py-3 rounded-xl glass-input outline-none"
                    placeholder="9876543210"
                    maxLength={10}
                  />
                </div>
                {requestForm.formState.errors.mobileNumber && (
                  <p className="text-xs text-destructive mt-1">{requestForm.formState.errors.mobileNumber.message}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={requestMutation.isPending}
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-primary to-indigo-600 hover:from-primary/90 hover:to-indigo-500 text-white font-semibold py-3.5 px-4 rounded-xl shadow-lg shadow-primary/25 transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed mt-4"
              >
                {requestMutation.isPending ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Sending OTP...
                  </>
                ) : (
                  <>
                    Login with OTP
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={verifyForm.handleSubmit(onVerifySubmit)} className="space-y-5">
              <div className="space-y-2 text-center mb-6">
                <p className="text-sm text-white/80">We've sent a 6-digit code to</p>
                <p className="font-semibold text-white tracking-widest">{mobileNumber}</p>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-white/80">Enter OTP</label>
                <div className="relative">
                  <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
                  <input
                    {...verifyForm.register("otp")}
                    className="w-full pl-11 pr-4 py-3 rounded-xl glass-input outline-none tracking-widest text-lg font-mono text-center"
                    placeholder="••••••"
                    maxLength={6}
                  />
                </div>
                {verifyForm.formState.errors.otp && (
                  <p className="text-xs text-destructive mt-1 text-center">{verifyForm.formState.errors.otp.message}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={verifyMutation.isPending}
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-primary to-indigo-600 hover:from-primary/90 hover:to-indigo-500 text-white font-semibold py-3.5 px-4 rounded-xl shadow-lg shadow-primary/25 transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed mt-4"
              >
                {verifyMutation.isPending ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  <>
                    Verify & Login
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setStep("request")}
                className="w-full text-sm text-muted-foreground hover:text-white transition-colors py-2"
              >
                Use a different number
              </button>
            </form>
          )}

          <div className="mt-8 pt-6 border-t border-white/10 flex flex-col items-center gap-4 text-sm">
            <div className="text-muted-foreground">
              New here?{" "}
              <Link href="/signup" className="text-primary hover:text-primary-foreground font-medium transition-colors">
                Sign up
              </Link>
            </div>
            <Link href="/admin/login" className="text-white/60 hover:text-white font-medium transition-colors flex items-center gap-1">
              Go to Admin Portal
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </Layout>
  );
}
