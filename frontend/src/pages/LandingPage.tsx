import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  Building2,
  Cpu,
  FileBarChart,
  Lock,
  Network,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { FederatedNetworkSVG } from "../components/FederatedNetworkSVG";
import { Hospital } from "../lib/api";

const previewHospitals: Hospital[] = [
  {
    id: 1,
    hospital_name: "Apollo Node",
    node_identifier: "hospital-node-1",
    status: "training",
    is_enabled: true,
    dataset_id: 1,
    distribution_label: "Dataset A",
    local_samples: 2500,
    model_version: "v0.4.0",
    training_progress: 80,
    last_communication: new Date().toISOString(),
    privacy_config: { dp_enabled: true, secagg_enabled: true },
    created_at: new Date().toISOString(),
  },
  {
    id: 2,
    hospital_name: "CityCare Node",
    node_identifier: "hospital-node-2",
    status: "training",
    is_enabled: true,
    dataset_id: 1,
    distribution_label: "Dataset B",
    local_samples: 1800,
    model_version: "v0.4.0",
    training_progress: 80,
    last_communication: new Date().toISOString(),
    privacy_config: { dp_enabled: true, secagg_enabled: true },
    created_at: new Date().toISOString(),
  },
  {
    id: 3,
    hospital_name: "Metro Health",
    node_identifier: "hospital-node-3",
    status: "active",
    is_enabled: true,
    dataset_id: 1,
    distribution_label: "Dataset C",
    local_samples: 3200,
    model_version: "v0.4.0",
    training_progress: 100,
    last_communication: new Date().toISOString(),
    privacy_config: { dp_enabled: true, secagg_enabled: true },
    created_at: new Date().toISOString(),
  },
  {
    id: 4,
    hospital_name: "Research Center",
    node_identifier: "hospital-node-4",
    status: "active",
    is_enabled: true,
    dataset_id: 1,
    distribution_label: "Dataset D",
    local_samples: 1500,
    model_version: "v0.4.0",
    training_progress: 100,
    last_communication: new Date().toISOString(),
    privacy_config: { dp_enabled: true, secagg_enabled: true },
    created_at: new Date().toISOString(),
  },
];

export const LandingPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#0B1220] text-slate-100">
      {/* Top Navbar */}
      <header className="border-b border-slate-800/70 bg-[#0B1220]/90 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-teal-400 to-cyan-500 flex items-center justify-center">
              <Activity className="w-5 h-5 text-[#0B1220]" />
            </div>
            <div>
              <span className="font-semibold text-white tracking-tight">Clinifed AI</span>
              <span className="ml-2 text-[11px] px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-300 border border-teal-500/30">
                Research Platform
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-sm text-slate-300">
            <a href="#architecture" className="hover:text-teal-300 transition-colors">
              Architecture
            </a>
            <a href="#privacy" className="hover:text-teal-300 transition-colors">
              Privacy Engine
            </a>
            <a href="#features" className="hover:text-teal-300 transition-colors">
              Capabilities
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              to="/auth"
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-300 hover:text-white transition-colors"
            >
              Sign In
            </Link>
            <Link
              to="/auth"
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-teal-500 hover:bg-teal-400 text-[#0B1220] transition-colors flex items-center gap-1.5"
            >
              Launch Workspace <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-6 pt-16 pb-20 grid lg:grid-cols-2 gap-12 items-center">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="space-y-6"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#142235] border border-teal-500/30 text-xs text-teal-300">
            <Sparkles className="w-3.5 h-3.5" />
            Intelligence Without Moving Patient Data
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white leading-tight">
            Train Together. <span className="text-teal-400">Protect Every Patient.</span>
          </h1>
          <p className="text-lg text-slate-400 leading-relaxed">
            Collaborative healthcare intelligence powered by federated learning. Train across
            institutions without moving sensitive patient data.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Link
              to="/auth"
              className="px-6 py-3 rounded-xl bg-teal-500 hover:bg-teal-400 text-[#0B1220] font-semibold text-sm flex items-center gap-2 shadow-lg shadow-teal-500/20 transition-all"
            >
              Launch Workspace <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="#architecture"
              className="px-6 py-3 rounded-xl bg-[#142235] hover:bg-slate-800 border border-slate-700 text-slate-200 font-medium text-sm transition-colors"
            >
              Explore Architecture
            </a>
          </div>
          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-800/80 text-xs">
            <div>
              <div className="text-lg font-semibold text-white">FedAvg</div>
              <div className="text-slate-400">Weighted Aggregation</div>
            </div>
            <div>
              <div className="text-lg font-semibold text-cyan-400">Opacus RDP</div>
              <div className="text-slate-400">Differential Privacy</div>
            </div>
            <div>
              <div className="text-lg font-semibold text-teal-400">SecAgg</div>
              <div className="text-slate-400">Pairwise Masking</div>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6 }}
          className="panel-card p-4"
        >
          <div className="flex items-center justify-between mb-3 px-1">
            <span className="text-xs font-medium text-slate-300">
              Live Simulated Hospital Federation
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
              4 Active Nodes · 0 Raw Images Transferred
            </span>
          </div>
          <FederatedNetworkSVG hospitals={previewHospitals} phase="uploading" height={320} />
        </motion.div>
      </section>

      {/* How Federated Learning Works */}
      <section id="architecture" className="border-t border-slate-800/80 bg-[#0F192B]/60 py-16">
        <div className="max-w-7xl mx-auto px-6">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl font-bold text-white">How Federated Learning Works</h2>
            <p className="text-sm text-slate-400 mt-2">
              Each participating hospital operates as an independent training node. Only protected
              model updates leave the node boundary.
            </p>
          </div>
          <div className="grid md:grid-cols-4 gap-5">
            {[
              {
                step: "01",
                title: "Global Initialization",
                desc: "The central coordinator initializes the diagnostic CNN and distributes weights to participating nodes.",
                icon: Cpu,
              },
              {
                step: "02",
                title: "Local Node Training",
                desc: "Each hospital trains locally on its isolated dataset partition. Raw radiographs never leave the node.",
                icon: Building2,
              },
              {
                step: "03",
                title: "DP & Secure Masking",
                desc: "Gradients are clipped with Gaussian noise (Opacus RDP) and masked via pairwise secure aggregation.",
                icon: Lock,
              },
              {
                step: "04",
                title: "FedAvg Aggregation",
                desc: "The coordinator averages protected updates weighted by sample counts to produce the next global model.",
                icon: Network,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="panel-card p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono text-teal-400">STEP {item.step}</span>
                    <Icon className="w-4 h-4 text-cyan-400" />
                  </div>
                  <h3 className="font-semibold text-white text-sm">{item.title}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Privacy & Features */}
      <section id="privacy" className="max-w-7xl mx-auto px-6 py-16">
        <div id="features" className="grid md:grid-cols-3 gap-6">
          <div className="panel-card p-6 space-y-3">
            <ShieldCheck className="w-6 h-6 text-teal-400" />
            <h3 className="font-semibold text-white">Differential Privacy Accounting</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Per-step gradient clipping and Gaussian noise with Rényi Differential Privacy (RDP)
              tracking of cumulative epsilon and delta budgets.
            </p>
          </div>
          <div className="panel-card p-6 space-y-3">
            <FileBarChart className="w-6 h-6 text-cyan-400" />
            <h3 className="font-semibold text-white">Measured Benchmarking</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Compare Single Hospital, Independent Local, and Federated Learning models on a
              held-out evaluation set with real Precision, Recall, F1, and ROC-AUC.
            </p>
          </div>
          <div className="panel-card p-6 space-y-3">
            <Activity className="w-6 h-6 text-teal-400" />
            <h3 className="font-semibold text-white">Live Training & Audit Reports</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Stream real-time round metrics via WebSockets, inspect node-level logs, and export
              comprehensive PDF and CSV research reports.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 py-8 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span>Clinifed AI · One Intelligence. Multiple Hospitals. No Centralized Patient Data.</span>
          <span>Research & Engineering Prototype · Not for Clinical Diagnosis</span>
        </div>
      </footer>
    </div>
  );
};
