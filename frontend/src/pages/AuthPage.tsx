import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Activity, ArrowRight, Shield } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export const AuthPage: React.FC = () => {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("researcher@clinifed.ai");
  const [password, setPassword] = useState("clinifed123");
  const [role, setRole] = useState("Researcher");
  const [organization, setOrganization] = useState("Clinifed Research Network");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register({ name, email, password, role, organization });
      }
      navigate("/dashboard");
    } catch (err: any) {
      setError(err.message || "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1220] flex items-center justify-center p-6">
      <div className="w-full max-w-md panel-card p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-400 to-cyan-500 flex items-center justify-center">
            <Activity className="w-5 h-5 text-[#0B1220]" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">Clinifed AI Workspace</h1>
            <p className="text-xs text-slate-400">Intelligence Without Moving Patient Data</p>
          </div>
        </div>

        <div className="flex rounded-lg bg-[#0B1220] p-1 border border-slate-800">
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
              mode === "login" ? "bg-teal-500 text-[#0B1220]" : "text-slate-400 hover:text-white"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode("register")}
            className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
              mode === "register" ? "bg-teal-500 text-[#0B1220]" : "text-slate-400 hover:text-white"
            }`}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "register" && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Dr. Elena Vance"
                  className="w-full bg-[#0B1220] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Role</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full bg-[#0B1220] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
                  >
                    <option>Researcher</option>
                    <option>Hospital Administrator</option>
                    <option>Platform Administrator</option>
                    <option>Viewer</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Organization
                  </label>
                  <input
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    className="w-full bg-[#0B1220] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-[#0B1220] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-[#0B1220] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-[#0B1220] font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            {submitting ? "Authenticating..." : mode === "login" ? "Enter Workspace" : "Register & Launch"}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="pt-4 border-t border-slate-800 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <Shield className="w-3.5 h-3.5 text-teal-400" />
            <span>Demo credentials prefilled (researcher@clinifed.ai / clinifed123)</span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setEmail("admin@clinifed.ai");
                setPassword("clinifed123");
              }}
              className="text-[11px] px-2.5 py-1 rounded bg-[#0B1220] border border-slate-700 text-slate-300 hover:border-teal-500"
            >
              Use Admin Demo
            </button>
            <button
              type="button"
              onClick={() => {
                setEmail("hospital@clinifed.ai");
                setPassword("clinifed123");
              }}
              className="text-[11px] px-2.5 py-1 rounded bg-[#0B1220] border border-slate-700 text-slate-300 hover:border-teal-500"
            >
              Use Hospital Admin Demo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
