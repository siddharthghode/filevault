import { useState } from "react";
import { GoogleLogin, type CredentialResponse } from "@react-oauth/google";
import { AlertCircle, ArrowLeft, Lock, ShieldCheck } from "lucide-react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { getApiErrorMessage } from "@/api/client";
import { useAuth } from "@/app/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function LoginPage() {
  const { isAuthenticated, loginWithGoogle } = useAuth();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const fromPath = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || "/dashboard";

  if (isAuthenticated) {
    return <Navigate to={fromPath} replace />;
  }

  const handleGoogleSuccess = async (response: CredentialResponse) => {
    if (!response.credential) {
      setErrorMsg("Google did not return an identity credential.");
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      await loginWithGoogle(response.credential);
      toast.success("Welcome back to FileVault");
      navigate(fromPath, { replace: true });
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, "Authentication failed. Please try again."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-slate-50 px-4 py-8">
      <div className="mx-auto w-full max-w-6xl">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to home
        </Link>
      </div>

      <div className="mx-auto my-auto w-full max-w-md py-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Sign in to FileVault</h1>
          <p className="mt-1 text-sm text-slate-500">
            Access your encrypted personal cloud storage workspace
          </p>
        </div>

        <Card className="border-slate-200/90 shadow-card">
          <CardHeader className="text-center">
            <CardTitle>Continue with Google</CardTitle>
            <CardDescription>
              Verified OpenID Connect authentication—no separate password required.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {errorMsg && (
              <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {!googleClientId || googleClientId.includes("your-google-oauth-client-id") ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
                <p className="font-semibold">Google Client ID not configured</p>
                <p className="mt-1 leading-relaxed">
                  Set <code className="rounded bg-amber-100 px-1 py-0.5">VITE_GOOGLE_CLIENT_ID</code>{" "}
                  and <code className="rounded bg-amber-100 px-1 py-0.5">GOOGLE_OAUTH_CLIENT_ID</code>{" "}
                  in your environment configuration to enable Google Sign-In.
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-2">
                <div className={isSubmitting ? "pointer-events-none opacity-60" : ""}>
                  <GoogleLogin
                    onSuccess={handleGoogleSuccess}
                    onError={() =>
                      setErrorMsg("Google Sign-In popup failed or was dismissed.")
                    }
                    theme="outline"
                    size="large"
                    text="continue_with"
                    shape="rectangular"
                    width="320"
                  />
                </div>
                {isSubmitting && (
                  <p className="mt-3 text-xs font-medium text-indigo-600">
                    Verifying identity with FileVault...
                  </p>
                )}
              </div>
            )}

            <div className="flex items-center justify-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
              <Lock className="h-3.5 w-3.5 text-slate-400" />
              <span>Tokens verified server-side via Google OIDC</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="text-center text-xs text-slate-400">
        FileVault • Private Cloud Storage Platform
      </div>
    </div>
  );
}
