"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type ElementType } from "react";
import {
  AlertCircle, CheckCircle2, ChevronDown, Clock3, Database, FileText,
  FileUp, Loader2, Plus, Search, SlidersHorizontal, Trash2, Upload, X,
} from "lucide-react";

type DocumentStatus = "Approved" | "Pending" | "Rejected";
type ProcessingStatus = "Pending" | "Processing" | "Completed" | "Failed";
type DocumentCategory =
  | "Railway Rules" | "Refund Rules" | "Luggage Rules" | "Passenger Charter"
  | "Safety Guidelines" | "Station Rules" | "Ticket Rules" | "FAQ" | "Railway Manuals";

type RailwayDocument = {
  id: number;
  title: string;
  description: string;
  category: DocumentCategory | string;
  original_filename: string;
  file_type: string;
  verification_status: DocumentStatus;
  processing_status: ProcessingStatus;
  processing_error?: string;
  is_indexed: boolean;
  uploaded_at: string;
};

const RAW_API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";
const API_BASE_URL = RAW_API_URL.endsWith("/api")
  ? RAW_API_URL
  : `${RAW_API_URL.replace(/\/$/, "")}/api`;
const DOCUMENTS_API = `${API_BASE_URL}/admin/documents/`;

const categories: DocumentCategory[] = [
  "Railway Rules", "Refund Rules", "Luggage Rules", "Passenger Charter",
  "Safety Guidelines", "Station Rules", "Ticket Rules", "FAQ", "Railway Manuals",
];
const inputClass = "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100";

// Must match the admin OTP login page:
// sessionStorage.setItem("adminAccessToken", data.access)
function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem("adminAccessToken");
}

async function apiRequest<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = getAccessToken();
  if (!token) throw new Error("Admin login token not found. Please log in again.");

  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  headers.set("Authorization", `Bearer ${token}`);
  // FormData ke liye Content-Type manually set mat karein; browser boundary add karta hai.
  if (!(init.body instanceof FormData)) headers.set("Content-Type", "application/json");

  const response = await fetch(url, { ...init, headers, cache: "no-store" });
  const data = await response.json().catch(() => ({} as Record<string, unknown>));
  if (!response.ok) {
    if (response.status === 401) {
      throw new Error(
        "Your admin access token is invalid or has expired. Please log out and log in again using OTP in this browser tab."
      );
    }
    if (response.status === 403) {
      throw new Error(
        "Access denied. Your account must have admin or staff permissions."
      );
    }
    const message =
      data.message ||
      data.detail ||
      data.error ||
      `API request failed (${response.status})`;
    throw new Error(message);
  }
  return data as T;
}

export default function RagDocumentsPage() {
  const [documents, setDocuments] = useState<RailwayDocument[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [showFilters, setShowFilters] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<DocumentCategory>("Railway Rules");
  const [fileError, setFileError] = useState("");
  const [pageError, setPageError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [busyDocumentId, setBusyDocumentId] = useState<number | null>(null)
  const [deletingDocumentId, setDeletingDocumentId] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setPageError("");
    try {
      const response = await apiRequest<{ success: boolean; results?: RailwayDocument[]; message?: string }>(DOCUMENTS_API);
      if (!response.success) throw new Error(response.message || "Unable to load documents.");
      setDocuments(response.results || []);
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "An error occurred while loading documents.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadDocuments(); }, [loadDocuments]);

  const resetUploadForm = () => {
    setSelectedFile(null); setTitle(""); setDescription("");
    setCategory("Railway Rules"); setFileError("");
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setFileError("");
    if (!file) return;
    if (!/\.(pdf|txt)$/i.test(file.name)) {
      setFileError("Only PDF and TXT files are supported."); event.target.value = ""; setSelectedFile(null); return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setFileError("File size must be 10 MB or less."); event.target.value = ""; setSelectedFile(null); return;
    }
    setSelectedFile(file);
    if (!title.trim()) setTitle(file.name.replace(/\.(pdf|txt)$/i, ""));
  };

  const closeUpload = () => { setShowUpload(false); resetUploadForm(); };

  const handleUpload = async () => {
    if (!selectedFile) { setFileError("Please select a PDF or TXT file."); return; }
    if (!title.trim()) { setFileError("Document title is required."); return; }
    setUploading(true); setPageError(""); setSuccessMessage(""); setFileError("");
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("title", title.trim());
      formData.append("description", description.trim());
      formData.append("category", category);
      const response = await apiRequest<{ success: boolean; message?: string }>(DOCUMENTS_API, { method: "POST", body: formData });
      if (!response.success) throw new Error(response.message || "Upload failed.");
      setSuccessMessage(response.message || "Document uploaded. Verification is pending.");
      closeUpload();
      await loadDocuments();
    } catch (error) {
      setFileError(error instanceof Error ? error.message : "Document upload failed.");
    } finally { setUploading(false); }
  };

  const updateVerification = async (documentId: number, verificationStatus: "Approved" | "Rejected") => {
    setBusyDocumentId(documentId); setPageError(""); setSuccessMessage("");
    try {
      const response = await apiRequest<{ success: boolean; message?: string }>(`${DOCUMENTS_API}${documentId}/verify/`, {
        method: "POST", body: JSON.stringify({ verification_status: verificationStatus }),
      });
      if (!response.success) throw new Error(response.message || "Verification update failed.");
      setSuccessMessage(response.message || `Document ${verificationStatus.toLowerCase()}.`);
      await loadDocuments();
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Verification update failed.");
    } finally { setBusyDocumentId(null); }
  };

  const deleteDocument = async (doc: RailwayDocument) => {
    const confirmed = window.confirm(
      `Delete "${doc.title}" permanently? This will remove its database record, uploaded file, and indexed RAG chunks.`
    );
    if (!confirmed) return;

    setDeletingDocumentId(doc.id);
    setPageError("");
    setSuccessMessage("");
    try {
      const response = await apiRequest<{ success: boolean; message?: string }>(
        `${DOCUMENTS_API}${doc.id}/`,
        { method: "DELETE" }
      );
      if (!response.success) throw new Error(response.message || "Document delete failed.");
      setSuccessMessage(response.message || "Document deleted successfully.");
      setDocuments((current) => current.filter((item) => item.id !== doc.id));
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Document delete failed.");
    } finally {
      setDeletingDocumentId(null);
    }
  };

  const filteredDocuments = useMemo(() => documents.filter((doc) => {
    const q = search.trim().toLowerCase();
    const matchesSearch = !q || [doc.title, doc.description || "", doc.category || "", doc.original_filename || ""]
      .some((value) => value.toLowerCase().includes(q));
    return matchesSearch && (statusFilter === "All" || doc.verification_status === statusFilter)
      && (categoryFilter === "All" || doc.category === categoryFilter);
  }), [documents, search, statusFilter, categoryFilter]);

  const indexedCount = documents.filter((doc) => doc.is_indexed).length;
  const pendingCount = documents.filter((doc) => doc.verification_status === "Pending").length;
  const rejectedCount = documents.filter((doc) => doc.verification_status === "Rejected").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-slate-500"><Database size={16} /><span>Admin</span><span>/</span><span className="text-slate-700">RAG Documents</span></div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">RAG Documents</h1>
          <p className="mt-1 text-sm text-slate-500">Manage documents used by the Railway AI knowledge and RAG system.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => void loadDocuments()} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Refresh</button>
          <button onClick={() => setShowUpload(true)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"><Plus size={18} /> Upload Document</button>
        </div>
      </div>

      {pageError && <div className="flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle size={18} className="shrink-0" />{pageError}</div>}
      {successMessage && <div className="flex gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700"><CheckCircle2 size={18} className="shrink-0" />{successMessage}</div>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <SummaryCard title="Total Documents" value={documents.length} icon={FileText} description="Saved in database" />
        <SummaryCard title="Indexed" value={indexedCount} icon={CheckCircle2} description="Available for RAG" />
        <SummaryCard title="Pending" value={pendingCount} icon={Clock3} description="Awaiting verification" />
        <SummaryCard title="Rejected" value={rejectedCount} icon={AlertCircle} description="Not approved" />
        <SummaryCard title="Indexed Chunks" value="—" icon={Database} description="Chunk count API not available" />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1"><Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search document, category, or file name..." className={`${inputClass} pl-10`} /></div>
          <button onClick={() => setShowFilters((v) => !v)} className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition ${showFilters ? "border-blue-200 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}><SlidersHorizontal size={17} /> Filters <ChevronDown size={16} className={showFilters ? "rotate-180" : ""} /></button>
          {(search || statusFilter !== "All" || categoryFilter !== "All") && <button onClick={() => { setSearch(""); setStatusFilter("All"); setCategoryFilter("All"); }} className="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-500 hover:bg-slate-100">Clear</button>}
        </div>
        {showFilters && <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2"><FilterSelect label="Category" value={categoryFilter} onChange={setCategoryFilter} options={["All", ...categories]} /><FilterSelect label="Verification Status" value={statusFilter} onChange={setStatusFilter} options={["All", "Pending", "Approved", "Rejected"]} /></div>}
      </div>

      <div className="flex items-center justify-between"><p className="text-sm text-slate-500">Showing <span className="font-semibold text-slate-800">{filteredDocuments.length}</span> of <span className="font-semibold text-slate-800">{documents.length}</span> documents</p>{loading && <span className="flex items-center gap-2 text-xs text-slate-500"><Loader2 size={14} className="animate-spin" /> Loading</span>}</div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto"><table className="w-full min-w-[1050px]"><thead><tr className="border-b border-slate-200 bg-slate-50">{["Document", "Category", "File", "Verification", "Processing", "Uploaded", "Actions"].map((heading) => <th key={heading} className="px-5 py-4 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">{heading}</th>)}</tr></thead>
          <tbody>{!loading && filteredDocuments.length === 0 ? <tr><td colSpan={7} className="px-5 py-16 text-center"><EmptyState hasFilters={Boolean(search || statusFilter !== "All" || categoryFilter !== "All")} onUpload={() => setShowUpload(true)} /></td></tr> : filteredDocuments.map((doc) => <tr key={doc.id} className="border-b border-slate-100 last:border-0">
            <td className="px-5 py-4"><div className="flex items-center gap-3"><FileText className="text-blue-600" /><div><p className="font-semibold text-slate-800">{doc.title}</p><p className="mt-1 text-xs text-slate-400">{doc.original_filename}</p></div></div></td>
            <td className="px-5 py-4 text-sm text-slate-600">{doc.category || "—"}</td><td className="px-5 py-4 text-sm uppercase text-slate-600">{doc.file_type || "—"}</td>
            <td className="px-5 py-4"><StatusBadge status={doc.verification_status} /></td><td className="px-5 py-4 text-sm text-slate-600" title={doc.processing_error || ""}>{doc.processing_status}{doc.is_indexed ? " · Indexed" : ""}</td>
            <td className="px-5 py-4 text-sm text-slate-600">{doc.uploaded_at ? new Date(doc.uploaded_at).toLocaleDateString() : "—"}</td>
            <td className="px-5 py-4"><div className="flex items-center gap-2">{doc.verification_status === "Pending" && <><button disabled={busyDocumentId === doc.id || deletingDocumentId === doc.id} onClick={() => void updateVerification(doc.id, "Approved")} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Approve</button><button disabled={busyDocumentId === doc.id || deletingDocumentId === doc.id} onClick={() => void updateVerification(doc.id, "Rejected")} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Reject</button></>}{busyDocumentId === doc.id && <Loader2 size={15} className="animate-spin" />}<button type="button" disabled={deletingDocumentId === doc.id || busyDocumentId === doc.id} onClick={() => void deleteDocument(doc)} title="Delete document permanently" aria-label={`Delete ${doc.title}`} className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50">{deletingDocumentId === doc.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}Delete</button></div></td>
          </tr>)}</tbody></table></div>
      </div>

      {showUpload && <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5"><button aria-label="Close upload dialog" className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={closeUpload} /><div className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-6"><div><h2 className="text-lg font-bold text-slate-900">Upload RAG Document</h2><p className="mt-1 text-xs text-slate-500">Select a file and enter its document details.</p></div><button onClick={closeUpload} className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"><X size={19} /></button></div>
        <div className="space-y-5 overflow-y-auto p-5 sm:p-6">
          <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4"><div className="flex flex-col gap-3 sm:flex-row sm:items-center"><div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-blue-600"><Upload size={22} /></div><div className="min-w-0 flex-1"><p className="text-sm font-semibold text-slate-800">{selectedFile?.name || "No file selected"}</p><p className="mt-1 text-xs text-slate-500">{selectedFile ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB` : "PDF or TXT · Maximum 10 MB"}</p></div><button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"><FileUp size={17} /> Choose File</button></div><input ref={fileRef} type="file" accept=".pdf,.txt,application/pdf,text/plain" onChange={handleFileChange} className="hidden" />{fileError && <p className="mt-3 text-sm text-red-600">{fileError}</p>}</div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2"><FormField label="Document Title"><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Railway Passenger Rules" className={inputClass} /></FormField><FormField label="Category"><select value={category} onChange={(e) => setCategory(e.target.value as DocumentCategory)} className={inputClass}>{categories.map((item) => <option key={item}>{item}</option>)}</select></FormField></div>
          <FormField label="Description"><textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="Briefly describe this document..." className={`${inputClass} resize-none`} /></FormField>
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">Uploaded documents will remain Pending until an admin approves them. RAG indexing is not triggered by this frontend action yet.</p>
          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end"><button onClick={closeUpload} disabled={uploading} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Close</button><button onClick={() => void handleUpload()} disabled={uploading || !selectedFile} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{uploading ? <Loader2 size={17} className="animate-spin" /> : <Upload size={17} />}{uploading ? "Uploading..." : "Upload Document"}</button></div>
        </div></div></div>}
    </div>
  );
}

function SummaryCard({ title, value, icon: Icon, description }: { title: string; value: string | number; icon: ElementType; description: string }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"><div className="flex items-start justify-between"><div><p className="text-sm font-medium text-slate-500">{title}</p><p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{value}</p><p className="mt-1 text-xs text-slate-400">{description}</p></div><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><Icon size={21} /></div></div></div>;
}
function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: string[] }) {
  return <div><label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</label><select value={value} onChange={(e) => onChange(e.target.value)} className={inputClass}>{options.map((item) => <option key={item} value={item}>{item === "All" ? `All ${label}` : item}</option>)}</select></div>;
}
function FormField({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><label className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</label>{children}</div>;
}
function StatusBadge({ status }: { status: DocumentStatus }) {
  const styles: Record<DocumentStatus, string> = { Approved: "bg-emerald-50 text-emerald-700 border-emerald-100", Pending: "bg-amber-50 text-amber-700 border-amber-100", Rejected: "bg-red-50 text-red-700 border-red-100" };
  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${styles[status]}`}>{status}</span>;
}
function EmptyState({ hasFilters, onUpload }: { hasFilters: boolean; onUpload: () => void }) {
  return <div className="flex flex-col items-center justify-center"><div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400"><FileText size={22} /></div><h3 className="mt-3 text-sm font-semibold text-slate-800">{hasFilters ? "No matching documents" : "No documents uploaded yet"}</h3><p className="mt-1 max-w-sm text-xs text-slate-500">{hasFilters ? "Try changing your search or filters." : "Upload a document to get started."}</p>{!hasFilters && <button onClick={onUpload} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"><Plus size={15} /> Add Document</button>}</div>;
}
