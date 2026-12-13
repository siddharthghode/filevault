import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, LogOut, ShieldCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";

import { authApi } from "@/api/auth";
import { getApiErrorMessage } from "@/api/client";
import { useAuth } from "@/app/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatFullDate } from "@/utils/format";

const profileSchema = z.object({
  first_name: z.string().trim().max(150, "Max 150 characters"),
  last_name: z.string().trim().max(150, "Max 150 characters"),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export function SettingsPage() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      first_name: user?.first_name || "",
      last_name: user?.last_name || "",
    },
  });

  useEffect(() => {
    if (user) {
      reset({
        first_name: user.first_name,
        last_name: user.last_name,
      });
    }
  }, [user, reset]);

  const updateMutation = useMutation({
    mutationFn: (values: ProfileFormValues) => authApi.updateMe(values),
    onSuccess: (updated) => {
      setUser(updated);
      toast.success("Profile updated");
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Unable to update profile"));
    },
  });

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Account Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your profile information, Google authentication status, and active session.
        </p>
      </div>

      {/* Identity Card */}
      <Card>
        <CardHeader>
          <CardTitle>Profile Details</CardTitle>
          <CardDescription>
            Your verified Google email cannot be changed directly; display name updates are saved to
            your FileVault account.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center gap-4">
            {user?.profile.avatar_url ? (
              <img
                src={user.profile.avatar_url}
                alt={user.full_name}
                className="h-14 w-14 rounded-full border border-slate-200 object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-indigo-100 text-lg font-bold text-indigo-700">
                {user?.full_name?.[0]?.toUpperCase() || "U"}
              </div>
            )}
            <div>
              <p className="text-base font-semibold text-slate-900">{user?.full_name}</p>
              <div className="mt-1 flex items-center gap-2">
                <span className="text-xs text-slate-500">{user?.email}</span>
                <Badge variant="success" className="gap-1 text-[10px]">
                  <CheckCircle2 className="h-3 w-3" />
                  Google Verified
                </Badge>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleSubmit((vals) => updateMutation.mutate(vals))}
            className="space-y-4 border-t border-slate-100 pt-5"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="first_name">First name</Label>
                <Input id="first_name" {...register("first_name")} />
                {errors.first_name && (
                  <p className="text-xs text-red-600">{errors.first_name.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="last_name">Last name</Label>
                <Input id="last_name" {...register("last_name")} />
                {errors.last_name && (
                  <p className="text-xs text-red-600">{errors.last_name.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email address</Label>
              <Input id="email" value={user?.email || ""} disabled className="bg-slate-50" />
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={!isDirty || updateMutation.isPending}>
                {updateMutation.isPending ? "Saving..." : "Save changes"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Security & Session Card */}
      <Card>
        <CardHeader>
          <CardTitle>Security & Session</CardTitle>
          <CardDescription>OpenID Connect authentication and active session controls</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 text-indigo-600" />
              <div className="text-xs">
                <p className="font-semibold text-slate-900">Google OpenID Connect + Rotating JWT</p>
                <p className="mt-1 text-slate-500">
                  Member since {user ? formatFullDate(user.date_joined) : "—"}
                </p>
              </div>
            </div>
            <Badge variant="default">Active</Badge>
          </div>

          <div className="flex items-center justify-between pt-2">
            <div className="text-xs text-slate-500">
              Sign out and revoke your active refresh token on this browser.
            </div>
            <Button variant="outline" onClick={handleLogout} className="text-red-600 hover:bg-red-50 hover:text-red-700">
              <LogOut className="h-4 w-4" />
              Sign out
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
