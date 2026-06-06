"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { Upload, FileText, CheckCircle, Clock } from "lucide-react";

export default function DecisionsPage() {
  const [transcript, setTranscript] = useState("");
  const [title, setTitle] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [decisions, setDecisions] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);

  const loadData = async () => {
    try {
      const decRes = await api.decisions.listDecisions();
      setDecisions(decRes.decisions);
      const tasksRes = await api.decisions.listTasks();
      setTasks(tasksRes.tasks);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleUpload = async () => {
    if (!transcript || !title) return;
    setIsUploading(true);
    try {
      await api.decisions.uploadMeeting(title, transcript);
      setTranscript("");
      setTitle("");
      await loadData();
    } catch (e) {
      console.error(e);
      alert("Failed to upload and analyze meeting.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file && (file.type === "text/plain" || file.name.endsWith(".txt") || file.name.endsWith(".md"))) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setTranscript(e.target?.result as string);
        if (!title) setTitle(file.name.replace(/\.[^/.]+$/, ""));
      };
      reader.readAsText(file);
    } else {
      alert("Please drop a valid .txt or .md file.");
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-12">
      <div>
        <h1 className="text-3xl font-bold mb-2 text-[var(--text)]">Decision Intelligence</h1>
        <p className="text-[var(--text-muted)]">Extract decisions and tasks from meeting transcripts automatically.</p>
      </div>

      <div className="bg-[var(--surface-2)] border border-[var(--border)] rounded-xl p-6">
        <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
          <Upload className="w-5 h-5 text-indigo-400" />
          Upload Meeting Transcript
        </h2>
        <div 
          className={`space-y-4 transition-all ${isDragging ? 'bg-indigo-500/10 border-indigo-500/50 scale-[1.02]' : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <input
            type="text"
            placeholder="Meeting Title (e.g. Q3 Roadmap Planning)"
            className="w-full bg-[var(--bg)] border border-[var(--border)] rounded-lg p-3 text-[var(--text)] focus:outline-none focus:border-indigo-500"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <div className="relative">
            <textarea
              placeholder="Paste raw meeting transcript here or drag & drop a .txt file..."
              className={`w-full h-32 bg-[var(--bg)] border border-[var(--border)] rounded-lg p-3 text-[var(--text)] focus:outline-none focus:border-indigo-500 ${isDragging ? 'border-dashed border-2 border-indigo-400' : ''}`}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
            />
            {isDragging && (
              <div className="absolute inset-0 flex items-center justify-center bg-indigo-900/50 rounded-lg pointer-events-none">
                <p className="text-indigo-200 font-medium">Drop file to read transcript</p>
              </div>
            )}
          </div>
          <button
            onClick={handleUpload}
            disabled={isUploading || !transcript || !title}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-6 py-2 rounded-lg font-medium transition-colors"
          >
            {isUploading ? "Analyzing..." : "Analyze Transcript"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-6">
          <h2 className="text-2xl font-bold flex items-center gap-2 text-[var(--text)]">
            <FileText className="w-6 h-6 text-emerald-400" />
            Decision Memory Engine
          </h2>
          {decisions.length === 0 ? (
            <p className="text-[var(--text-muted)]">No decisions extracted yet.</p>
          ) : (
            decisions.map((d) => (
              <div key={d.id} className="bg-[var(--surface-2)] border border-[var(--border)] rounded-xl p-5">
                <h3 className="text-lg font-semibold text-[var(--text)]">{d.title}</h3>
                <p className="text-[var(--text-muted)] mt-2">{d.description}</p>
                <div className="mt-4 pt-4 border-t border-[var(--border)] flex items-center justify-between text-sm">
                  <span className="text-indigo-400 bg-indigo-400/10 px-3 py-1 rounded-full">
                    Owner: {d.owner}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="space-y-6">
          <h2 className="text-2xl font-bold flex items-center gap-2 text-[var(--text)]">
            <CheckCircle className="w-6 h-6 text-blue-400" />
            Task Kanban
          </h2>
          {tasks.length === 0 ? (
            <p className="text-[var(--text-muted)]">No tasks extracted yet.</p>
          ) : (
            <div className="space-y-3">
              {tasks.map((t) => (
                <div key={t.id} className="bg-[var(--surface-2)] border border-[var(--border)] rounded-xl p-4 flex items-start gap-4">
                  <div className="mt-1">
                    <Clock className="w-5 h-5 text-[var(--text-subtle)]" />
                  </div>
                  <div>
                    <h3 className="font-medium text-[var(--text)]">{t.title}</h3>
                    <p className="text-sm text-[var(--text-muted)] mt-1">Assignee: {t.assignee}</p>
                    {t.due_date && <p className="text-sm text-red-400 mt-1">Due: {t.due_date}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
