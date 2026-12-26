import React, { useMemo, useState } from 'react';
import { Pin, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import {
  getTrackInfo,
  type StudyNote,
  type UserProfile,
} from '../types/fedprep';
import { summarizeNote } from '../lib/api';
import { deleteNote, saveNote, toggleNotePin } from '../lib/firestoreSync';

interface NotesViewProps {
  uid: string;
  profile: UserProfile;
  notes: StudyNote[];
}

export const NotesView: React.FC<NotesViewProps> = ({ uid, profile, notes }) => {
  const trackInfo = getTrackInfo(profile.examTrack);
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(trackInfo.subjects[0] || 'Physics');
  const [content, setContent] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [pinned, setPinned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (subjectFilter !== 'ALL' && n.subject !== subjectFilter) return false;
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.subject.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [notes, search, subjectFilter]);

  const startNew = () => {
    setEditingId(null);
    setTitle('');
    setSubject(trackInfo.subjects[0] || 'Physics');
    setContent('');
    setTagsText('');
    setPinned(false);
    setError(null);
  };

  const selectNote = (n: StudyNote) => {
    setEditingId(n.id);
    setTitle(n.title);
    setSubject(n.subject);
    setContent(n.content);
    setTagsText(n.tags.join(', '));
    setPinned(n.pinned);
    setError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const tags = tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const id = await saveNote({
        uid,
        id: editingId || undefined,
        title: title.trim(),
        subject,
        content: content.trim(),
        tags,
        pinned,
      });
      setEditingId(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save note.');
    } finally {
      setSaving(false);
    }
  };

  const handleSummarize = async () => {
    if (!content.trim() || summarizing) return;
    setSummarizing(true);
    setError(null);
    try {
      const { summary } = await summarizeNote({
        title: title.trim() || 'Study Note',
        content: content.trim(),
        subject,
        language: profile.tutorLanguage,
      });
      if (summary) {
        setContent(summary);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI summary failed.');
    } finally {
      setSummarizing(false);
    }
  };

  const uniqueSubjects = Array.from(new Set([...trackInfo.subjects, ...notes.map((n) => n.subject)]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Study Notes &amp; Bookmarks
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Organize summaries and formulas synced live with your Android app.
          </p>
        </div>
        <button
          type="button"
          onClick={startNew}
          className="btn-3d btn-3d-primary inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-sm font-bold w-fit"
        >
          <Plus className="h-4 w-4" />
          New Note
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Search & Notes List */}
        <div className="lg:col-span-5 rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d overflow-hidden">
          <div className="p-4 border-b border-blue-50 dark:border-slate-800 space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search notes..."
                className="h-9 w-full rounded-xl border-2 border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] pl-9 pr-3 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <select
              aria-label="Filter by subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="h-9 w-full rounded-xl border-2 border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-3 text-xs font-semibold text-slate-800 dark:text-slate-200"
            >
              <option value="ALL">All subjects ({notes.length})</option>
              {uniqueSubjects.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="max-h-[520px] overflow-y-auto divide-y divide-blue-50 dark:divide-slate-800">
            {filteredNotes.length === 0 ? (
              <p className="p-5 text-sm text-slate-500 dark:text-slate-400">
                No matching notes found.
              </p>
            ) : (
              filteredNotes.map((n) => (
                <div
                  key={n.id}
                  onClick={() => selectNote(n)}
                  className={`p-4 cursor-pointer transition-colors ${
                    editingId === n.id
                      ? 'bg-blue-50/90 dark:bg-blue-950/40'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {n.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {n.subject}
                        {n.tags.length > 0 && ` · ${n.tags.slice(0, 2).join(', ')}`}
                        {n.pinned && ' · Pinned'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label="Toggle pin"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleNotePin(uid, n.id, !n.pinned);
                        }}
                        className={`p-1 ${n.pinned ? 'text-blue-600 dark:text-sky-400' : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete note"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (editingId === n.id) startNew();
                          deleteNote(uid, n.id);
                        }}
                        className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                    {n.content}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: Editor */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 rounded-2xl border-2 border-blue-100/90 dark:border-slate-700 bg-white dark:bg-[#131D33] card-3d p-6 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Note title..."
              className="sm:col-span-2 h-10 rounded-xl border-2 border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-3 text-sm font-medium text-slate-900 dark:text-white"
            />
            <select
              aria-label="Note subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="h-10 rounded-xl border-2 border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-3 text-sm text-slate-900 dark:text-white"
            >
              {uniqueSubjects.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <textarea
            rows={13}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write formulas, solved examples, or paste rough lecture notes to organize with AI..."
            className="w-full rounded-xl border-2 border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] p-4 text-sm text-slate-900 dark:text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />

          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="Tags (comma-separated, e.g., FBISE, Ch-3)"
              className="h-10 flex-1 rounded-xl border-2 border-blue-100 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1221] px-3 text-xs text-slate-900 dark:text-white"
            />
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
              <input
                type="checkbox"
                checked={pinned}
                onChange={(e) => setPinned(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              Pin note
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-blue-50 dark:border-slate-800">
            <button
              type="button"
              disabled={summarizing || !content.trim()}
              onClick={handleSummarize}
              className="btn-3d btn-3d-secondary inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${summarizing ? 'animate-spin' : ''}`} />
              {summarizing ? 'Organizing...' : 'Summarize with AI'}
            </button>

            <button
              type="submit"
              disabled={saving || !title.trim() || !content.trim()}
              className="btn-3d btn-3d-primary inline-flex h-10 items-center gap-2 rounded-xl px-5 text-sm font-bold"
            >
              {saving ? 'Saving...' : editingId ? 'Update Note' : 'Save Note'}
            </button>
          </div>

          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
        </form>
      </div>
    </div>
  );
};
