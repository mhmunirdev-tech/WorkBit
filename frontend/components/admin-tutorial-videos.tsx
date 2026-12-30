"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Pencil, Plus, Trash2, Upload, Video } from "lucide-react";
import { api } from "../lib/api";
import { showToast } from "../lib/toast";
import { Alert, AlertDescription } from "./ui/alert";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";

type TutorialVideo = {
  id: string;
  title: string;
  description: string;
  video_url: string;
  is_active: boolean;
  sort_order: number;
};

type TutorialForm = {
  title: string;
  description: string;
  video_url: string;
  is_active: boolean;
  sort_order: string;
};

const emptyForm: TutorialForm = {
  title: "",
  description: "",
  video_url: "",
  is_active: false,
  sort_order: "0",
};

export function AdminTutorialVideos() {
  const [videos, setVideos] = useState<TutorialVideo[]>([]);
  const [form, setForm] = useState<TutorialForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function loadVideos() {
    setLoading(true);
    setError("");
    try {
      setVideos(await api<TutorialVideo[]>("/admin/tutorial-videos"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Tutorial videos could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadVideos();
  }, []);

  function editVideo(video: TutorialVideo) {
    setEditingId(video.id);
    setForm({
      title: video.title,
      description: video.description,
      video_url: video.video_url,
      is_active: video.is_active,
      sort_order: String(video.sort_order),
    });
    setError("");
  }

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function uploadVideo(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const payload = new FormData();
      payload.set("file", file);
      const result = await api<{ video_url: string }>("/admin/tutorial-videos/upload-video", {
        method: "POST",
        body: payload,
      });
      setForm((current) => ({ ...current, video_url: result.video_url }));
      showToast({ title: "Video uploaded", description: "The video URL is ready to save.", variant: "success" });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Tutorial video upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function saveVideo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const payload = { ...form, sort_order: Number(form.sort_order) };
    try {
      const path = editingId ? `/admin/tutorial-videos/${editingId}` : "/admin/tutorial-videos";
      await api<TutorialVideo>(path, {
        method: editingId ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      await loadVideos();
      showToast({
        title: editingId ? "Tutorial updated" : "Tutorial added",
        description: "The tutorial video settings have been saved.",
        variant: "success",
      });
      resetForm();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Tutorial video could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteVideo(video: TutorialVideo) {
    if (!window.confirm(`Delete "${video.title}"? This cannot be undone.`)) return;
    setError("");
    try {
      await api<void>(`/admin/tutorial-videos/${video.id}/delete`, { method: "POST" });
      setVideos((current) => current.filter((item) => item.id !== video.id));
      if (editingId === video.id) resetForm();
      showToast({ title: "Tutorial deleted", description: `"${video.title}" was removed.`, variant: "success" });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Tutorial video could not be deleted.");
    }
  }

  return (
    <main className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-8 lg:px-12">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-extrabold tracking-[0.16em] text-[#ef6800]">LANDING PAGE CONTENT</p>
          <h1 className="m-0 text-3xl font-bold tracking-tight text-[#303438]">Tutorial videos</h1>
          <p className="mb-0 mt-2 max-w-2xl text-sm text-[#747b80]">Manage the three videos shown above the landing page footer. Add a direct HTTPS MP4/WebM URL or upload an MP4 or WebM file.</p>
        </div>
        <Button type="button" variant="outline" onClick={() => { resetForm(); setError(""); }}>
          <Plus size={16} /> New tutorial
        </Button>
      </header>

      {error && <Alert className="mb-5 border-red-200 bg-red-50 text-red-800" variant="destructive" role="alert"><AlertDescription>{error}</AlertDescription></Alert>}

      <div className="grid gap-6 lg:grid-cols-[minmax(300px,.85fr)_minmax(0,1.15fr)]">
        <Card className="h-fit rounded-2xl border-[#f1e7e0] p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-xl bg-[#fff0e4] text-[#f26500]"><Video size={21} /></span>
            <div>
              <p className="m-0 text-xs font-bold tracking-wide text-[#ef6800]">{editingId ? "EDIT VIDEO" : "NEW VIDEO"}</p>
              <h2 className="mb-0 mt-1 text-xl font-bold text-[#303438]">{editingId ? "Update tutorial" : "Add a tutorial"}</h2>
            </div>
          </div>
          <form className="flex flex-col gap-4" onSubmit={(event) => void saveVideo(event)}>
            <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#41484d]">
              Title
              <Input required maxLength={120} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Getting started with WorkBit" />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#41484d]">
              Description
              <Textarea maxLength={500} rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="A short explanation shown under the video." />
              <span className="text-right text-xs font-normal text-[#80888d]">{form.description.length}/500</span>
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#41484d]">
              HTTPS video URL
              <Input required type="url" maxLength={1024} value={form.video_url} onChange={(event) => setForm({ ...form, video_url: event.target.value })} placeholder="https://example.com/tutorial.mp4" />
              <span className="text-xs font-normal text-[#747b80]">Use a direct MP4 or WebM link. An uploaded file will fill this field.</span>
            </label>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#edcdb5] bg-[#fffaf6] px-4 py-3 text-sm font-bold text-[#df6200] hover:bg-[#fff3e8]">
              <Upload size={16} />
              {uploading ? "Uploading video…" : "Upload video (max 50 MB)"}
              <input className="sr-only" type="file" accept="video/mp4,video/webm" disabled={uploading || saving} onChange={(event) => { void uploadVideo(event.target.files?.[0]); event.currentTarget.value = ""; }} />
            </label>
            {form.video_url && <video className="aspect-video w-full rounded-xl bg-[#17191b] object-contain" src={form.video_url} controls preload="metadata" />}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#41484d]">
                Display order
                <Input type="number" min={0} max={10000} step={1} value={form.sort_order} onChange={(event) => setForm({ ...form, sort_order: event.target.value })} />
              </label>
              <label className="flex items-center gap-2 self-end pb-2 text-sm font-semibold text-[#41484d]">
                <input className="size-4 accent-[#f26500]" type="checkbox" checked={form.is_active} onChange={(event) => setForm({ ...form, is_active: event.target.checked })} />
                Publish on landing page
              </label>
            </div>
            <p className="m-0 text-xs leading-relaxed text-[#747b80]">Only three videos can be published at once. Lower display order appears first.</p>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={saving || uploading || !form.video_url}>{saving ? "Saving…" : editingId ? "Save changes" : "Save tutorial"}</Button>
              {editingId && <Button type="button" variant="outline" onClick={resetForm}>Cancel</Button>}
            </div>
          </form>
        </Card>

        <section aria-labelledby="tutorial-library-title">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <p className="mb-1 text-xs font-extrabold tracking-[0.16em] text-[#ef6800]">CONTENT LIBRARY</p>
              <h2 className="m-0 text-xl font-bold text-[#303438]" id="tutorial-library-title">Saved tutorials</h2>
            </div>
            <span className="rounded-full bg-[#fff0e4] px-3 py-1 text-sm font-bold text-[#e96800]">{videos.length}</span>
          </div>
          {loading ? (
            <Card className="rounded-xl border-[#f1e7e0] p-6 text-sm text-[#747b80] shadow-none">Loading tutorial videos…</Card>
          ) : videos.length === 0 ? (
            <Card className="flex min-h-48 flex-col items-center justify-center gap-2 rounded-2xl border-dashed border-[#edcdb5] bg-[#fffaf6] p-6 text-center shadow-none">
              <Video className="text-[#ef6800]" size={28} />
              <strong className="text-[#303438]">No tutorials yet</strong>
              <span className="text-sm text-[#747b80]">Add a URL or upload a video to publish your first tutorial.</span>
            </Card>
          ) : (
            <div className="flex flex-col gap-3">
              {videos.map((video) => (
                <Card className="flex flex-col gap-4 rounded-xl border-[#f1e7e0] p-4 shadow-none sm:flex-row" key={video.id}>
                  <video className="aspect-video w-full shrink-0 rounded-lg bg-[#17191b] object-contain sm:w-48" src={video.video_url} controls preload="metadata" />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="m-0 truncate text-base font-bold text-[#303438]">{video.title}</h3>
                        <p className="mb-0 mt-1 line-clamp-2 text-sm leading-relaxed text-[#747b80]">{video.description || "No description"}</p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${video.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                        {video.is_active ? "Published" : "Draft"}
                      </span>
                    </div>
                    <p className="mt-2 break-all text-xs text-[#8a9297]">Order {video.sort_order}</p>
                    <div className="mt-auto flex gap-2 pt-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => editVideo(video)}><Pencil size={14} /> Edit</Button>
                      <Button type="button" variant="outline" size="sm" onClick={() => void deleteVideo(video)}><Trash2 size={14} /> Delete</Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
