import {
  ArrowRight,
  FolderKanban,
  HardDrive,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import { Link } from "react-router-dom";

import { useAuth } from "@/app/AuthContext";
import NeonGlyphs from "@/components/NeonGlyphs";
import { Button } from "@/components/ui/button";

const FEATURES = [
  {
    icon: Lock,
    title: "Private S3 Storage",
    description:
      "Every file is encrypted with AES-256 at rest in private Amazon S3 storage and accessed solely via short-lived presigned URLs.",
  },
  {
    icon: ShieldCheck,
    title: "Verified Google OIDC",
    description:
      "Zero passwords to leak. Cryptographic ID token validation and strict tenant isolation ensure only you see your vault.",
  },
  {
    icon: FolderKanban,
    title: "Structured Organization",
    description:
      "Create nested folders, move items effortlessly, and filter across documents, media, code, and archives in milliseconds.",
  },
  {
    icon: Search,
    title: "Instant Previews & Search",
    description:
      "Inspect images, PDFs, code, audio, and video directly in the browser without downloading first.",
  },
  {
    icon: HardDrive,
    title: "Live Quota Analytics",
    description:
      "Track storage consumption across file categories with real-time quota meters and cleanup insights.",
  },
  {
    icon: UploadCloud,
    title: "Resilient Multi-File Uploads",
    description:
      "Drag-and-drop uploads with progress tracking, SHA-256 integrity hashing, and atomic database guarantees.",
  },
];

export function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-900">FileVault</span>
          </Link>
          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Button asChild>
                <Link to="/dashboard">
                  Open Vault
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <>
                <Button variant="ghost" asChild>
                  <Link to="/login">Sign in</Link>
                </Button>
                <Button asChild>
                  <Link to="/login">
                    Get started
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-b from-slate-50 via-white to-white">
        <div className="pointer-events-none absolute inset-0">
          <NeonGlyphs
            colors={["#4f46e5", "#06b6d4", "#7c3aed", "#0284c7", "#6366f1"]}
            cellSize={16}
            depth={12}
            tilt={25}
            turn={0}
            perspective={60}
            sway={0.5}
            density={0.1}
            speed={0.15}
            trails={0.25}
            glow={0.5}
            scramble={0.5}
            fade={0.75}
            aberration={0.35}
            opacity={0.35}
            lightMode={true}
            mouseInteraction={true}
            burstOnClick={true}
          />
        </div>
        <div className="relative z-10 mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-medium text-indigo-700">
              <Sparkles className="h-3.5 w-3.5" />
              Enterprise-grade personal cloud storage on AWS
            </div>
            <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
              Your private files,{" "}
              <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                organized and encrypted.
              </span>
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-slate-600">
              FileVault combines minimal design with production cloud security—private S3 object
              isolation, verified Google Sign-In, instant in-browser previews, and real-time storage
              analytics.
            </p>
            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button size="lg" asChild className="w-full sm:w-auto">
                <Link to={isAuthenticated ? "/dashboard" : "/login"}>
                  {isAuthenticated ? "Go to Dashboard" : "Continue with Google"}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild className="w-full sm:w-auto">
                <a href="#features">Explore architecture</a>
              </Button>
            </div>
          </div>

          {/* Minimal Product Preview Card */}
          <div className="mx-auto mt-16 max-w-4xl rounded-2xl border border-slate-200/90 bg-white p-3 shadow-card">
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-6 sm:p-8">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                  <p className="text-xs font-medium text-slate-500">Storage Encryption</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">AES-256</p>
                  <p className="mt-1 text-xs text-emerald-600">Private S3 Bucket</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                  <p className="text-xs font-medium text-slate-500">Access Links</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">120s TTL</p>
                  <p className="mt-1 text-xs text-indigo-600">Presigned SigV4 URLs</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                  <p className="text-xs font-medium text-slate-500">Identity Layer</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">OIDC + JWT</p>
                  <p className="mt-1 text-xs text-violet-600">Strict Tenant Isolation</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Built for clarity, speed, and security
          </h2>
          <p className="mt-3 text-sm text-slate-600 sm:text-base">
            Every workflow is designed around strict ownership boundaries and effortless file
            management.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feat) => (
            <div
              key={feat.title}
              className="rounded-xl border border-slate-200/90 bg-white p-6 shadow-soft transition-all hover:border-indigo-200 hover:shadow-card"
            >
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <feat.icon className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-slate-900">{feat.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{feat.description}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-slate-200/80 bg-slate-50 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <p>© {new Date().getFullYear()} FileVault. Private Personal Cloud Storage.</p>
          <p>Backed by PostgreSQL RDS, Amazon S3 & OpenID Connect</p>
        </div>
      </footer>
    </div>
  );
}
