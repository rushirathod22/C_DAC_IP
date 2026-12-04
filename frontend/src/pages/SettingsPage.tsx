import React from "react";
import { AlertCircle, Shield, UserCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export const SettingsPage: React.FC = () => {
  const { user } = useAuth();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Workspace & Settings</h1>
        <p className="text-sm text-slate-400 mt-1">
          Researcher profile, organization details, and Responsible AI governance notice.
        </p>
      </div>

      <div className="panel-card p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <UserCheck className="w-4 h-4 text-teal-400" />
          <span>User Profile & Role</span>
        </div>
        <div className="grid sm:grid-cols-2 gap-4 text-xs">
          <div className="p-3 rounded-lg bg-[#0B1220] border border-slate-800">
            <div className="text-slate-400">Name</div>
            <div className="text-white font-medium mt-1">{user?.name}</div>
          </div>
          <div className="p-3 rounded-lg bg-[#0B1220] border border-slate-800">
            <div className="text-slate-400">Email</div>
            <div className="text-white font-medium mt-1">{user?.email}</div>
          </div>
          <div className="p-3 rounded-lg bg-[#0B1220] border border-slate-800">
            <div className="text-slate-400">Assigned Role</div>
            <div className="text-teal-400 font-medium mt-1">{user?.role}</div>
          </div>
          <div className="p-3 rounded-lg bg-[#0B1220] border border-slate-800">
            <div className="text-slate-400">Organization</div>
            <div className="text-white font-medium mt-1">{user?.organization}</div>
          </div>
        </div>
      </div>

      <div className="panel-card p-6 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
          <AlertCircle className="w-4 h-4" />
          <span>Product Limitations & Responsible AI</span>
        </div>
        <ul className="list-disc pl-5 text-xs text-slate-300 space-y-1.5 leading-relaxed">
          <li>Clinifed AI is a research and engineering prototype, not a clinically approved diagnostic system.</li>
          <li>Model predictions must not be used for patient treatment decisions.</li>
          <li>Public medical imaging datasets may contain demographic and acquisition biases.</li>
          <li>
            Federated learning does not automatically guarantee privacy; differential privacy and
            secure aggregation operate under defined threat models.
          </li>
          <li>
            Local multi-node simulations do not establish production-grade hospital security or
            HIPAA/GDPR compliance.
          </li>
        </ul>
      </div>

      <div className="panel-card p-5 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2 text-slate-300">
          <Shield className="w-4 h-4 text-cyan-400" />
          <span>Clinifed AI v1.0.0 · Problem Statement 29</span>
        </div>
        <span className="text-slate-500">One Intelligence. Multiple Hospitals.</span>
      </div>
    </div>
  );
};
