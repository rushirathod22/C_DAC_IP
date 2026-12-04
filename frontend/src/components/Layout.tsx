import React, { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  Database,
  FileText,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Search,
  Settings,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const navItems = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { to: "/network", label: "Hospital Network", icon: Building2 },
  { to: "/datasets", label: "Datasets", icon: Database },
  { to: "/experiments/new", label: "Experiments", icon: FlaskConical },
  { to: "/performance", label: "Model Performance", icon: TrendingUp },
  { to: "/privacy", label: "Privacy Center", icon: ShieldCheck },
  { to: "/benchmarking", label: "Benchmarking", icon: BarChart3 },
  { to: "/reports", label: "Reports", icon: FileText },
  { to: "/settings", label: "Settings", icon: Settings },
];

export const Layout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [workspace, setWorkspace] = useState("NIH Chest X-Ray Consortium");
  const [searchQuery, setSearchQuery] = useState("");

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-[#0B1220] text-slate-100 flex">
      {/* Left Sidebar */}
      <aside className="w-64 shrink-0 bg-[#0F192B] border-r border-slate-800/80 flex flex-col">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-800/80">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-teal-400 to-cyan-500 flex items-center justify-center shadow-md shadow-teal-500/20">
            <Activity className="w-5 h-5 text-[#0B1220]" />
          </div>
          <div>
            <div className="font-semibold text-sm tracking-tight text-white">Clinifed AI</div>
            <div className="text-[11px] text-teal-400 font-medium">Federated Intelligence</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-teal-500/15 text-teal-300 border border-teal-500/30"
                      : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent"
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800/80">
          <div className="rounded-lg bg-[#142235] p-3 border border-slate-800/80 text-xs space-y-1">
            <div className="flex items-center justify-between text-slate-400">
              <span>Data Governance</span>
              <span className="inline-block w-2 h-2 rounded-full bg-teal-400" />
            </div>
            <div className="text-slate-300 font-medium">Local Node Isolation Active</div>
            <div className="text-[11px] text-slate-500">Research Prototype · Non-Clinical</div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation */}
        <header className="h-16 bg-[#0F192B]/90 backdrop-blur border-b border-slate-800/80 px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-4">
            <select
              value={workspace}
              onChange={(e) => setWorkspace(e.target.value)}
              className="bg-[#142235] border border-slate-700/80 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-200 focus:outline-none focus:border-teal-500"
            >
              <option>NIH Chest X-Ray Consortium</option>
              <option>Multi-Center Oncology Sandbox</option>
              <option>Cardiology Imaging Network</option>
            </select>

            <div className="relative hidden md:block">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search hospitals, experiments, rounds..."
                className="w-72 bg-[#142235] border border-slate-800 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-teal-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              title="Notifications"
              className="relative p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 transition-colors"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-cyan-400" />
            </button>

            <div className="flex items-center gap-3 pl-3 border-l border-slate-800">
              <div className="text-right hidden sm:block">
                <div className="text-xs font-medium text-white">{user?.name || "Researcher"}</div>
                <div className="text-[11px] text-slate-400">{user?.role || "Researcher"}</div>
              </div>
              <div className="w-8 h-8 rounded-full bg-teal-500/20 border border-teal-500/40 flex items-center justify-center text-xs font-semibold text-teal-300">
                {(user?.name || "R").charAt(0)}
              </div>
              <button
                onClick={handleLogout}
                title="Sign out"
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800/60 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-6 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
