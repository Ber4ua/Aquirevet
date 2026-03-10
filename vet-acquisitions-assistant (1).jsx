import { useState, useEffect } from "react";

const STAGES = ["LOI Signed", "Due Diligence", "Purchase Agreement", "Financing", "Final Review", "Closed"];

const STAGE_COLORS = {
  "LOI Signed": "#4A90D9",
  "Due Diligence": "#E8A838",
  "Purchase Agreement": "#7B6CF6",
  "Financing": "#E86438",
  "Final Review": "#38C4A8",
  "Closed": "#2ECC71",
};

const DD_CHECKLIST = [
  { id: "financials", label: "3 Years P&L Statements", category: "Financial" },
  { id: "tax_returns", label: "3 Years Tax Returns", category: "Financial" },
  { id: "accounts_rec", label: "Accounts Receivable Aging", category: "Financial" },
  { id: "revenue_breakdown", label: "Revenue Breakdown by Service", category: "Financial" },
  { id: "equipment_list", label: "Equipment List & Condition", category: "Operational" },
  { id: "lease", label: "Lease Agreement / Property Docs", category: "Operational" },
  { id: "staff_roster", label: "Staff Roster & Compensation", category: "Operational" },
  { id: "client_count", label: "Active Client Count (12mo)", category: "Operational" },
  { id: "licenses", label: "State Veterinary Licenses", category: "Legal" },
  { id: "corp_docs", label: "Corporate/Entity Documents", category: "Legal" },
  { id: "litigation", label: "Litigation History", category: "Legal" },
  { id: "contracts", label: "Vendor & Service Contracts", category: "Legal" },
  { id: "inventory", label: "Pharmaceutical Inventory", category: "Operational" },
  { id: "insurance", label: "Insurance Policies", category: "Legal" },
];

const INITIAL_DEALS = [
  {
    id: 1,
    name: "Riverside Animal Hospital",
    location: "Austin, TX",
    stage: "Due Diligence",
    purchasePrice: 2400000,
    revenue: 1800000,
    ebitda: 420000,
    targetClose: "2026-05-15",
    notes: "Owner retiring. Strong small animal practice.",
    checklist: {},
    tasks: [
      { id: 1, text: "Request 2023 tax returns", done: true },
      { id: 2, text: "Schedule site visit", done: false },
      { id: 3, text: "Review lease (expires 2028)", done: false },
    ],
    contacts: [{ name: "Dr. James Novak", role: "Owner", email: "jnovak@riverside.vet" }],
  },
  {
    id: 2,
    name: "Paws & Claws Clinic",
    location: "Denver, CO",
    stage: "Purchase Agreement",
    purchasePrice: 1750000,
    revenue: 1200000,
    ebitda: 295000,
    targetClose: "2026-04-30",
    notes: "Mixed practice. Two associate vets staying post-close.",
    checklist: { financials: true, tax_returns: true, lease: true },
    tasks: [
      { id: 1, text: "Red-line purchase agreement", done: false },
      { id: 2, text: "Confirm associate retention terms", done: true },
    ],
    contacts: [{ name: "Dr. Maria Santos", role: "Owner", email: "msantos@pawsclaws.vet" }],
  },
  {
    id: 3,
    name: "Northside Vet Center",
    location: "Chicago, IL",
    stage: "Financing",
    purchasePrice: 3100000,
    revenue: 2600000,
    ebitda: 610000,
    targetClose: "2026-06-01",
    notes: "High volume. Real estate included in deal.",
    checklist: { financials: true, tax_returns: true, accounts_rec: true, equipment_list: true, lease: true, licenses: true },
    tasks: [
      { id: 1, text: "Submit SBA loan application", done: true },
      { id: 2, text: "Appraisal ordered", done: true },
      { id: 3, text: "Environmental report", done: false },
    ],
    contacts: [{ name: "Dr. Allen Park", role: "Owner", email: "apark@northsidevc.com" }],
  },
];

function fmt(n) {
  return n >= 1000000 ? `$${(n / 1000000).toFixed(1)}M` : `$${(n / 1000).toFixed(0)}K`;
}

function daysUntil(dateStr) {
  const diff = new Date(dateStr) - new Date();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export default function App() {
  const [deals, setDeals] = useState(INITIAL_DEALS);
  const [selectedDeal, setSelectedDeal] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [aiQuery, setAiQuery] = useState("");
  const [aiResponse, setAiResponse] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [newTask, setNewTask] = useState("");
  const [showAddDeal, setShowAddDeal] = useState(false);
  const [emailDraft, setEmailDraft] = useState("");
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailType, setEmailType] = useState("follow_up");

  const deal = selectedDeal !== null ? deals.find((d) => d.id === selectedDeal) : null;

  function updateDeal(id, patch) {
    setDeals((ds) => ds.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  }

  function toggleCheck(dealId, itemId) {
    const d = deals.find((x) => x.id === dealId);
    const updated = { ...d.checklist, [itemId]: !d.checklist[itemId] };
    updateDeal(dealId, { checklist: updated });
  }

  function toggleTask(dealId, taskId) {
    const d = deals.find((x) => x.id === dealId);
    const tasks = d.tasks.map((t) => (t.id === taskId ? { ...t, done: !t.done } : t));
    updateDeal(dealId, { tasks });
  }

  function addTask(dealId) {
    if (!newTask.trim()) return;
    const d = deals.find((x) => x.id === dealId);
    const tasks = [...d.tasks, { id: Date.now(), text: newTask, done: false }];
    updateDeal(dealId, { tasks });
    setNewTask("");
  }

  function deleteTask(dealId, taskId) {
    const d = deals.find((x) => x.id === dealId);
    updateDeal(dealId, { tasks: d.tasks.filter((t) => t.id !== taskId) });
  }

  async function askAI() {
    if (!aiQuery.trim() || !deal) return;
    setAiLoading(true);
    setAiResponse("");
    try {
      const context = `You are an expert M&A advisor specializing in veterinary practice acquisitions. 
      Current deal: ${deal.name} in ${deal.location}
      Stage: ${deal.stage}
      Purchase Price: ${fmt(deal.purchasePrice)}
      Revenue: ${fmt(deal.revenue)}
      EBITDA: ${fmt(deal.ebitda)}
      EBITDA Multiple: ${(deal.purchasePrice / deal.ebitda).toFixed(2)}x
      Target Close: ${deal.targetClose}
      Notes: ${deal.notes}
      Due Diligence completed: ${Object.entries(deal.checklist).filter(([,v])=>v).map(([k])=>k).join(", ") || "None yet"}
      Open tasks: ${deal.tasks.filter(t=>!t.done).map(t=>t.text).join(", ") || "None"}
      
      Answer the acquisitions manager's question concisely and professionally. Be specific to this deal.`;

      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: context,
          messages: [{ role: "user", content: aiQuery }],
        }),
      });
      const data = await res.json();
      setAiResponse(data.content?.[0]?.text || "No response.");
    } catch (e) {
      setAiResponse("Error contacting AI. Please try again.");
    }
    setAiLoading(false);
  }

  async function generateEmail() {
    if (!deal) return;
    setEmailLoading(true);
    setEmailDraft("");
    const types = {
      follow_up: "a professional follow-up email to the seller checking on document delivery status",
      dd_request: "a due diligence document request email listing what's still outstanding",
      status_update: "an internal status update email to leadership summarizing deal progress",
      closing_timeline: "an email to the seller outlining the anticipated closing timeline and next steps",
    };
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          messages: [{
            role: "user",
            content: `Write ${types[emailType]} for the acquisition of ${deal.name} in ${deal.location}. 
            Deal stage: ${deal.stage}. Purchase price: ${fmt(deal.purchasePrice)}. Target close: ${deal.targetClose}.
            Primary contact: ${deal.contacts[0]?.name} (${deal.contacts[0]?.role}).
            Notes: ${deal.notes}.
            Outstanding DD items: ${DD_CHECKLIST.filter(i => !deal.checklist[i.id]).map(i=>i.label).slice(0,5).join(", ")}.
            Write a professional, warm email. Include subject line. Sign off as "[Your Name], Acquisitions Manager".`
          }],
        }),
      });
      const data = await res.json();
      setEmailDraft(data.content?.[0]?.text || "");
    } catch (e) {
      setEmailDraft("Error generating email.");
    }
    setEmailLoading(false);
  }

  const ddCategories = [...new Set(DD_CHECKLIST.map(i => i.category))];
  const ddProgress = deal ? Math.round((Object.values(deal.checklist).filter(Boolean).length / DD_CHECKLIST.length) * 100) : 0;

  return (
    <div style={{ fontFamily: "'Georgia', serif", background: "#0F1117", minHeight: "100vh", color: "#E8E4DC" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700&family=Source+Sans+3:wght@300;400;500;600&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #0F1117; }
        .header { background: linear-gradient(135deg, #0F1117 0%, #1A1E2E 100%); border-bottom: 1px solid #2A2E3E; padding: 18px 28px; display: flex; align-items: center; justify-content: space-between; }
        .logo { font-family: 'Playfair Display', serif; font-size: 22px; font-weight: 700; color: #C9A84C; letter-spacing: 0.5px; }
        .logo span { color: #E8E4DC; font-weight: 400; }
        .subtitle { font-family: 'Source Sans 3', sans-serif; font-size: 12px; color: #6B7280; letter-spacing: 2px; text-transform: uppercase; margin-top: 2px; }
        .main { display: grid; grid-template-columns: 300px 1fr; height: calc(100vh - 65px); }
        .sidebar { background: #13161F; border-right: 1px solid #1E2130; overflow-y: auto; padding: 20px 0; }
        .sidebar-title { font-family: 'Source Sans 3', sans-serif; font-size: 10px; font-weight: 600; color: #6B7280; letter-spacing: 2.5px; text-transform: uppercase; padding: 0 20px 12px; }
        .deal-card { padding: 14px 20px; cursor: pointer; border-left: 3px solid transparent; transition: all 0.2s; margin-bottom: 2px; }
        .deal-card:hover { background: #1A1E2E; }
        .deal-card.active { background: #1A1E2E; border-left-color: #C9A84C; }
        .deal-name { font-family: 'Playfair Display', serif; font-size: 15px; color: #E8E4DC; font-weight: 600; }
        .deal-loc { font-family: 'Source Sans 3', sans-serif; font-size: 12px; color: #6B7280; margin-top: 3px; }
        .stage-badge { display: inline-block; font-family: 'Source Sans 3', sans-serif; font-size: 10px; font-weight: 600; letter-spacing: 1px; text-transform: uppercase; padding: 3px 8px; border-radius: 3px; margin-top: 7px; }
        .deal-price { font-family: 'Source Sans 3', sans-serif; font-size: 13px; color: #C9A84C; font-weight: 600; margin-top: 5px; }
        .content { overflow-y: auto; padding: 28px 32px; background: #0F1117; }
        .tabs { display: flex; gap: 4px; margin-bottom: 28px; border-bottom: 1px solid #1E2130; padding-bottom: 0; }
        .tab { font-family: 'Source Sans 3', sans-serif; font-size: 13px; font-weight: 500; color: #6B7280; padding: 10px 18px; cursor: pointer; border-bottom: 2px solid transparent; margin-bottom: -1px; transition: all 0.2s; letter-spacing: 0.5px; }
        .tab:hover { color: #E8E4DC; }
        .tab.active { color: #C9A84C; border-bottom-color: #C9A84C; }
        .section-title { font-family: 'Playfair Display', serif; font-size: 20px; color: #E8E4DC; margin-bottom: 20px; }
        .metrics-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 28px; }
        .metric-card { background: #13161F; border: 1px solid #1E2130; border-radius: 8px; padding: 18px; }
        .metric-label { font-family: 'Source Sans 3', sans-serif; font-size: 10px; font-weight: 600; color: #6B7280; letter-spacing: 2px; text-transform: uppercase; margin-bottom: 8px; }
        .metric-value { font-family: 'Playfair Display', serif; font-size: 24px; color: #C9A84C; }
        .metric-sub { font-family: 'Source Sans 3', sans-serif; font-size: 12px; color: #6B7280; margin-top: 4px; }
        .card { background: #13161F; border: 1px solid #1E2130; border-radius: 8px; padding: 20px; margin-bottom: 20px; }
        .card-title { font-family: 'Source Sans 3', sans-serif; font-size: 11px; font-weight: 600; color: #6B7280; letter-spacing: 2px; text-transform: uppercase; margin-bottom: 16px; }
        .task-item { display: flex; align-items: center; gap: 10px; padding: 9px 0; border-bottom: 1px solid #1A1D27; font-family: 'Source Sans 3', sans-serif; font-size: 14px; }
        .task-item:last-child { border-bottom: none; }
        .task-check { width: 16px; height: 16px; border: 1px solid #4A4E62; border-radius: 3px; cursor: pointer; display: flex; align-items: center; justify-content: center; flex-shrink: 0; transition: all 0.2s; }
        .task-check.done { background: #C9A84C; border-color: #C9A84C; }
        .task-text { flex: 1; color: #B8B4AC; }
        .task-text.done { text-decoration: line-through; color: #4A4E62; }
        .del-btn { background: none; border: none; color: #3A3E52; cursor: pointer; font-size: 16px; transition: color 0.2s; }
        .del-btn:hover { color: #E86438; }
        .input-row { display: flex; gap: 8px; margin-top: 12px; }
        .input-field { flex: 1; background: #0F1117; border: 1px solid #2A2E3E; border-radius: 6px; padding: 9px 14px; color: #E8E4DC; font-family: 'Source Sans 3', sans-serif; font-size: 13px; outline: none; }
        .input-field:focus { border-color: #C9A84C; }
        .btn { background: #C9A84C; color: #0F1117; border: none; border-radius: 6px; padding: 9px 18px; font-family: 'Source Sans 3', sans-serif; font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.2s; letter-spacing: 0.5px; }
        .btn:hover { background: #D9B85C; }
        .btn-outline { background: transparent; border: 1px solid #C9A84C; color: #C9A84C; }
        .btn-outline:hover { background: #C9A84C; color: #0F1117; }
        .btn:disabled { opacity: 0.5; cursor: not-allowed; }
        .dd-category { margin-bottom: 20px; }
        .dd-cat-title { font-family: 'Source Sans 3', sans-serif; font-size: 11px; font-weight: 600; color: #6B7280; letter-spacing: 2px; text-transform: uppercase; margin-bottom: 10px; }
        .dd-item { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-bottom: 1px solid #1A1D27; font-family: 'Source Sans 3', sans-serif; font-size: 14px; color: #B8B4AC; cursor: pointer; }
        .dd-item:hover { color: #E8E4DC; }
        .dd-item.done { color: #4A4E62; text-decoration: line-through; }
        .progress-bar { height: 6px; background: #1E2130; border-radius: 3px; margin-bottom: 20px; overflow: hidden; }
        .progress-fill { height: 100%; background: linear-gradient(90deg, #C9A84C, #D9B85C); border-radius: 3px; transition: width 0.5s ease; }
        .ai-response { background: #0F1117; border: 1px solid #2A2E3E; border-radius: 6px; padding: 16px; margin-top: 16px; font-family: 'Source Sans 3', sans-serif; font-size: 14px; color: #B8B4AC; line-height: 1.7; white-space: pre-wrap; }
        .ai-label { font-family: 'Source Sans 3', sans-serif; font-size: 10px; font-weight: 600; color: #C9A84C; letter-spacing: 2px; text-transform: uppercase; margin-bottom: 8px; }
        .select-field { background: #0F1117; border: 1px solid #2A2E3E; border-radius: 6px; padding: 9px 14px; color: #E8E4DC; font-family: 'Source Sans 3', sans-serif; font-size: 13px; outline: none; cursor: pointer; }
        .select-field:focus { border-color: #C9A84C; }
        .email-draft { background: #0F1117; border: 1px solid #2A2E3E; border-radius: 6px; padding: 16px; margin-top: 16px; font-family: 'Source Sans 3', sans-serif; font-size: 14px; color: #B8B4AC; line-height: 1.7; white-space: pre-wrap; min-height: 200px; }
        .stage-selector { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 12px; }
        .stage-btn { font-family: 'Source Sans 3', sans-serif; font-size: 11px; font-weight: 600; padding: 6px 12px; border-radius: 4px; border: 1px solid #2A2E3E; cursor: pointer; transition: all 0.2s; letter-spacing: 0.5px; background: transparent; color: #6B7280; }
        .stage-btn:hover { color: #E8E4DC; border-color: #4A4E62; }
        .stage-btn.active { color: #0F1117 !important; border-color: transparent !important; }
        .empty-state { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 70vh; color: #4A4E62; font-family: 'Source Sans 3', sans-serif; }
        .empty-icon { font-size: 48px; margin-bottom: 16px; }
        .empty-text { font-size: 16px; margin-bottom: 8px; color: #6B7280; }
        .pipeline-row { display: flex; gap: 12px; overflow-x: auto; padding-bottom: 12px; margin-bottom: 28px; }
        .pipeline-stage { flex: 1; min-width: 140px; }
        .pipeline-stage-label { font-family: 'Source Sans 3', sans-serif; font-size: 10px; font-weight: 600; color: #6B7280; letter-spacing: 2px; text-transform: uppercase; margin-bottom: 8px; text-align: center; }
        .pipeline-count { background: #13161F; border: 1px solid #1E2130; border-radius: 6px; padding: 12px; text-align: center; }
        .pipeline-num { font-family: 'Playfair Display', serif; font-size: 28px; }
        .days-badge { font-family: 'Source Sans 3', sans-serif; font-size: 12px; font-weight: 600; }
        .days-urgent { color: #E86438; }
        .days-ok { color: #38C4A8; }
        textarea.input-field { min-height: 80px; resize: vertical; }
        .copy-btn { background: #1A1E2E; border: 1px solid #2A2E3E; color: #B8B4AC; border-radius: 5px; padding: 6px 12px; font-size: 12px; cursor: pointer; font-family: 'Source Sans 3', sans-serif; transition: all 0.2s; margin-top: 10px; }
        .copy-btn:hover { background: #2A2E3E; color: #E8E4DC; }
        .loading-dots { display: inline-block; }
        .loading-dots::after { content: '...'; animation: dots 1.2s steps(4, end) infinite; }
        @keyframes dots { 0%, 20% { content: '.'; } 40% { content: '..'; } 60%, 100% { content: '...'; } }
        ::-webkit-scrollbar { width: 6px; } ::-webkit-scrollbar-track { background: #0F1117; } ::-webkit-scrollbar-thumb { background: #2A2E3E; border-radius: 3px; }
      `}</style>

      {/* Header */}
      <div className="header">
        <div>
          <div className="logo">Acquire<span>Vet</span></div>
          <div className="subtitle">Acquisitions Workflow Assistant</div>
        </div>
        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <span style={{ fontFamily: "'Source Sans 3', sans-serif", fontSize: "13px", color: "#6B7280" }}>
            {deals.length} Active Deals
          </span>
          <button className="btn" onClick={() => setShowAddDeal(true)} style={{ fontSize: "12px", padding: "7px 14px" }}>
            + New Deal
          </button>
        </div>
      </div>

      <div className="main">
        {/* Sidebar */}
        <div className="sidebar">
          <div className="sidebar-title">Deal Pipeline</div>
          {/* Pipeline summary */}
          <div style={{ padding: "0 16px 16px", borderBottom: "1px solid #1E2130", marginBottom: "12px" }}>
            {STAGES.slice(0, -1).map(stage => {
              const count = deals.filter(d => d.stage === stage).length;
              if (!count) return null;
              return (
                <div key={stage} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "5px 0" }}>
                  <span style={{ fontFamily: "'Source Sans 3', sans-serif", fontSize: "12px", color: "#6B7280" }}>{stage}</span>
                  <span style={{ fontFamily: "'Source Sans 3', sans-serif", fontSize: "12px", fontWeight: "600", color: STAGE_COLORS[stage], background: STAGE_COLORS[stage] + "22", padding: "2px 8px", borderRadius: "3px" }}>{count}</span>
                </div>
              );
            })}
          </div>
          {deals.map((d) => {
            const days = daysUntil(d.targetClose);
            return (
              <div key={d.id} className={`deal-card ${selectedDeal === d.id ? "active" : ""}`} onClick={() => { setSelectedDeal(d.id); setActiveTab("overview"); setAiResponse(""); setEmailDraft(""); }}>
                <div className="deal-name">{d.name}</div>
                <div className="deal-loc">📍 {d.location}</div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span className="stage-badge" style={{ background: STAGE_COLORS[d.stage] + "22", color: STAGE_COLORS[d.stage] }}>{d.stage}</span>
                  <span className={`days-badge ${days < 30 ? "days-urgent" : "days-ok"}`}>{days}d</span>
                </div>
                <div className="deal-price">{fmt(d.purchasePrice)}</div>
              </div>
            );
          })}
        </div>

        {/* Main Content */}
        <div className="content">
          {!deal ? (
            <div className="empty-state">
              <div className="empty-icon">🏥</div>
              <div className="empty-text">Select a deal to get started</div>
              <div style={{ fontSize: "13px", color: "#4A4E62" }}>Or add a new deal to your pipeline</div>
            </div>
          ) : (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "24px" }}>
                <div>
                  <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: "28px", color: "#E8E4DC", fontWeight: "700" }}>{deal.name}</h1>
                  <div style={{ fontFamily: "'Source Sans 3', sans-serif", fontSize: "14px", color: "#6B7280", marginTop: "4px" }}>📍 {deal.location} &nbsp;·&nbsp; Target Close: <span style={{ color: daysUntil(deal.targetClose) < 30 ? "#E86438" : "#38C4A8" }}>{deal.targetClose}</span></div>
                </div>
                <div>
                  <div style={{ fontFamily: "'Source Sans 3', sans-serif", fontSize: "10px", color: "#6B7280", letterSpacing: "2px", textTransform: "uppercase", marginBottom: "6px" }}>Move Stage</div>
                  <div className="stage-selector">
                    {STAGES.map(s => (
                      <button key={s} className={`stage-btn ${deal.stage === s ? "active" : ""}`}
                        style={deal.stage === s ? { background: STAGE_COLORS[s], color: "#0F1117" } : {}}
                        onClick={() => updateDeal(deal.id, { stage: s })}>
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Tabs */}
              <div className="tabs">
                {["overview", "due diligence", "tasks", "emails", "ai advisor"].map(tab => (
                  <div key={tab} className={`tab ${activeTab === tab ? "active" : ""}`} onClick={() => setActiveTab(tab)}>
                    {tab.charAt(0).toUpperCase() + tab.slice(1)}
                  </div>
                ))}
              </div>

              {/* OVERVIEW TAB */}
              {activeTab === "overview" && (
                <>
                  <div className="metrics-grid">
                    <div className="metric-card">
                      <div className="metric-label">Purchase Price</div>
                      <div className="metric-value">{fmt(deal.purchasePrice)}</div>
                    </div>
                    <div className="metric-card">
                      <div className="metric-label">Revenue (TTM)</div>
                      <div className="metric-value">{fmt(deal.revenue)}</div>
                    </div>
                    <div className="metric-card">
                      <div className="metric-label">EBITDA</div>
                      <div className="metric-value">{fmt(deal.ebitda)}</div>
                      <div className="metric-sub">{(deal.ebitda / deal.revenue * 100).toFixed(1)}% margin</div>
                    </div>
                    <div className="metric-card">
                      <div className="metric-label">EBITDA Multiple</div>
                      <div className="metric-value">{(deal.purchasePrice / deal.ebitda).toFixed(2)}x</div>
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                    <div className="card">
                      <div className="card-title">Deal Notes</div>
                      <textarea className="input-field" style={{ width: "100%", minHeight: "100px", resize: "vertical" }}
                        value={deal.notes}
                        onChange={e => updateDeal(deal.id, { notes: e.target.value })}
                        placeholder="Add deal notes..." />
                    </div>
                    <div className="card">
                      <div className="card-title">Key Contacts</div>
                      {deal.contacts.map((c, i) => (
                        <div key={i} style={{ padding: "10px 0", borderBottom: "1px solid #1A1D27" }}>
                          <div style={{ fontFamily: "'Playfair Display', serif", fontSize: "15px", color: "#E8E4DC" }}>{c.name}</div>
                          <div style={{ fontFamily: "'Source Sans 3', sans-serif", fontSize: "12px", color: "#6B7280" }}>{c.role}</div>
                          <div style={{ fontFamily: "'Source Sans 3', sans-serif", fontSize: "12px", color: "#C9A84C" }}>{c.email}</div>
                        </div>
                      ))}
                    </div>
                    <div className="card">
                      <div className="card-title">DD Progress</div>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
                        <span style={{ fontFamily: "'Source Sans 3', sans-serif", fontSize: "13px", color: "#6B7280" }}>
                          {Object.values(deal.checklist).filter(Boolean).length} / {DD_CHECKLIST.length} items complete
                        </span>
                        <span style={{ fontFamily: "'Playfair Display', serif", fontSize: "16px", color: "#C9A84C" }}>{ddProgress}%</span>
                      </div>
                      <div className="progress-bar"><div className="progress-fill" style={{ width: `${ddProgress}%` }} /></div>
                      <button className="btn btn-outline" style={{ fontSize: "12px", padding: "7px 14px" }} onClick={() => setActiveTab("due diligence")}>
                        View Checklist →
                      </button>
                    </div>
                    <div className="card">
                      <div className="card-title">Open Tasks</div>
                      {deal.tasks.filter(t => !t.done).slice(0, 4).map(t => (
                        <div key={t.id} style={{ padding: "7px 0", borderBottom: "1px solid #1A1D27", fontFamily: "'Source Sans 3', sans-serif", fontSize: "13px", color: "#B8B4AC" }}>
                          ⚡ {t.text}
                        </div>
                      ))}
                      {deal.tasks.filter(t => !t.done).length === 0 && <div style={{ color: "#38C4A8", fontFamily: "'Source Sans 3', sans-serif", fontSize: "13px" }}>✓ All tasks complete</div>}
                    </div>
                  </div>
                </>
              )}

              {/* DUE DILIGENCE TAB */}
              {activeTab === "due diligence" && (
                <div className="card">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                    <div className="card-title" style={{ margin: 0 }}>Due Diligence Checklist</div>
                    <span style={{ fontFamily: "'Playfair Display', serif", fontSize: "20px", color: "#C9A84C" }}>{ddProgress}%</span>
                  </div>
                  <div className="progress-bar" style={{ marginBottom: "24px" }}><div className="progress-fill" style={{ width: `${ddProgress}%` }} /></div>
                  {ddCategories.map(cat => (
                    <div key={cat} className="dd-category">
                      <div className="dd-cat-title">{cat}</div>
                      {DD_CHECKLIST.filter(i => i.category === cat).map(item => (
                        <div key={item.id} className={`dd-item ${deal.checklist[item.id] ? "done" : ""}`} onClick={() => toggleCheck(deal.id, item.id)}>
                          <div style={{ width: "18px", height: "18px", border: `1px solid ${deal.checklist[item.id] ? "#C9A84C" : "#4A4E62"}`, borderRadius: "3px", background: deal.checklist[item.id] ? "#C9A84C" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                            {deal.checklist[item.id] && <span style={{ color: "#0F1117", fontSize: "12px", fontWeight: "bold" }}>✓</span>}
                          </div>
                          {item.label}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}

              {/* TASKS TAB */}
              {activeTab === "tasks" && (
                <div className="card">
                  <div className="card-title">Action Items</div>
                  {deal.tasks.map(t => (
                    <div key={t.id} className="task-item">
                      <div className={`task-check ${t.done ? "done" : ""}`} onClick={() => toggleTask(deal.id, t.id)}>
                        {t.done && <span style={{ color: "#0F1117", fontSize: "11px", fontWeight: "bold" }}>✓</span>}
                      </div>
                      <span className={`task-text ${t.done ? "done" : ""}`}>{t.text}</span>
                      <button className="del-btn" onClick={() => deleteTask(deal.id, t.id)}>×</button>
                    </div>
                  ))}
                  <div className="input-row">
                    <input className="input-field" placeholder="Add a new task..." value={newTask}
                      onChange={e => setNewTask(e.target.value)}
                      onKeyDown={e => e.key === "Enter" && addTask(deal.id)} />
                    <button className="btn" onClick={() => addTask(deal.id)}>Add</button>
                  </div>
                </div>
              )}

              {/* EMAILS TAB */}
              {activeTab === "emails" && (
                <div className="card">
                  <div className="card-title">AI Email Drafts</div>
                  <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                    <select className="select-field" value={emailType} onChange={e => setEmailType(e.target.value)}>
                      <option value="follow_up">Seller Follow-Up</option>
                      <option value="dd_request">DD Document Request</option>
                      <option value="status_update">Internal Status Update</option>
                      <option value="closing_timeline">Closing Timeline</option>
                    </select>
                    <button className="btn" onClick={generateEmail} disabled={emailLoading}>
                      {emailLoading ? <span>Drafting<span className="loading-dots" /></span> : "Generate Draft"}
                    </button>
                  </div>
                  {emailDraft && (
                    <>
                      <div className="email-draft">{emailDraft}</div>
                      <button className="copy-btn" onClick={() => navigator.clipboard.writeText(emailDraft)}>📋 Copy to Clipboard</button>
                    </>
                  )}
                </div>
              )}

              {/* AI ADVISOR TAB */}
              {activeTab === "ai advisor" && (
                <div className="card">
                  <div className="card-title">AI Deal Advisor</div>
                  <p style={{ fontFamily: "'Source Sans 3', sans-serif", fontSize: "13px", color: "#6B7280", marginBottom: "16px", lineHeight: "1.6" }}>
                    Ask anything about this deal — valuation analysis, negotiation strategy, red flags, next steps, financing considerations, and more.
                  </p>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "12px" }}>
                    {["Is this valuation fair?", "What are the biggest risks?", "What should I negotiate?", "What's the ideal close sequence?"].map(q => (
                      <button key={q} className="copy-btn" style={{ cursor: "pointer" }} onClick={() => setAiQuery(q)}>{q}</button>
                    ))}
                  </div>
                  <textarea className="input-field" style={{ width: "100%", minHeight: "80px" }}
                    placeholder="e.g. What should I watch out for in the P&L for this practice?"
                    value={aiQuery} onChange={e => setAiQuery(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), askAI())} />
                  <div style={{ marginTop: "10px" }}>
                    <button className="btn" onClick={askAI} disabled={aiLoading || !aiQuery.trim()}>
                      {aiLoading ? <span>Thinking<span className="loading-dots" /></span> : "Ask AI Advisor"}
                    </button>
                  </div>
                  {aiResponse && (
                    <div>
                      <div className="ai-label" style={{ marginTop: "20px" }}>AI Advisor Response</div>
                      <div className="ai-response">{aiResponse}</div>
                      <button className="copy-btn" onClick={() => navigator.clipboard.writeText(aiResponse)}>📋 Copy</button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
