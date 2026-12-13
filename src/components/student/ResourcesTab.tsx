import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  ExternalLink,
  Flag,
  FolderOpen,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { CVS_PROGRAMMES, getProgrammeById } from '../../shared/catalog';
import type {
  AcademicResource,
  PaperCategory,
  ResourceCategory,
  UserAccount,
} from '../../shared/types';
import { apiFetch } from '../../utils/api';

const MATERIAL_TYPES: ResourceCategory[] = [
  'Notes',
  'PYQs',
  'Syllabus',
  'Readings',
  'Slides',
  'Assignments',
];

const PAPER_CATEGORIES: ('All' | PaperCategory)[] = [
  'All',
  'DSC',
  'DSE',
  'GE',
  'SEC',
  'VAC',
  'AEC',
];

interface ResourcesTabProps {
  user: UserAccount;
  resources: AcademicResource[];
  onResourcesChange: () => void;
}

export function ResourcesTab({
  user,
  resources,
  onResourcesChange,
}: ResourcesTabProps) {
  const [programmeId, setProgrammeId] = useState(user.programmeId);
  const [semester, setSemester] = useState<number>(user.semester);
  const [materialType, setMaterialType] = useState<'All' | ResourceCategory>('PYQs');
  const [paperCategory, setPaperCategory] = useState<'All' | PaperCategory>('All');
  const [query, setQuery] = useState('');
  const [showSuggestModal, setShowSuggestModal] = useState(false);

  // Suggest Material Form
  const [sugSubject, setSugSubject] = useState('');
  const [sugCode, setSugCode] = useState('');
  const [sugCategory, setSugCategory] = useState<PaperCategory>('DSC');
  const [sugType, setSugType] = useState<ResourceCategory>('Notes');
  const [sugTitle, setSugTitle] = useState('');
  const [sugUrl, setSugUrl] = useState('');
  const [sugError, setSugError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);

  const selectedProgramme = getProgrammeById(programmeId);

  const filteredResources = useMemo(() => {
    const q = query.trim().toLowerCase();
    return resources.filter((r) => {
      if (programmeId !== 'all' && r.programmeId !== programmeId) return false;
      if (semester !== 0 && r.semester !== semester) return false;
      if (materialType !== 'All' && r.materialType !== materialType) return false;
      if (paperCategory !== 'All' && r.paperCategory !== paperCategory) return false;
      if (
        q &&
        !r.subjectName.toLowerCase().includes(q) &&
        !r.paperCode.toLowerCase().includes(q) &&
        !r.title.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [resources, programmeId, semester, materialType, paperCategory, query]);

  async function handleToggleSave(resourceId: string) {
    await apiFetch(`/api/resources/${resourceId}/save`, {
      method: 'POST',
      userId: user.id,
    });
    onResourcesChange();
  }

  async function handleReportBroken(resourceId: string) {
    await apiFetch(`/api/resources/${resourceId}/report-broken`, {
      method: 'POST',
      userId: user.id,
    });
    setFeedback('Broken link reported for resource editor review.');
    onResourcesChange();
  }

  async function handleSuggestSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSugError('');
    if (!sugSubject.trim() || !sugTitle.trim() || !sugUrl.trim()) {
      setSugError('Subject name, resource title, and Google Drive link are required.');
      return;
    }
    setBusy(true);
    try {
      await apiFetch('/api/resources/suggest', {
        method: 'POST',
        userId: user.id,
        body: JSON.stringify({
          programmeId: programmeId === 'all' ? user.programmeId : programmeId,
          semester: semester === 0 ? user.semester : semester,
          subjectName: sugSubject,
          paperCode: sugCode,
          paperCategory: sugCategory,
          materialType: sugType,
          title: sugTitle,
          driveUrl: sugUrl,
        }),
      });
      setShowSuggestModal(false);
      setSugSubject('');
      setSugCode('');
      setSugTitle('');
      setSugUrl('');
      setFeedback('Material submitted for authorised resource editor approval.');
      onResourcesChange();
    } catch (err) {
      setSugError(err instanceof Error ? err.message : 'Unable to suggest material.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Summary */}
      <section className="bg-white rounded-2xl border border-[#17231D]/10 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display font-bold text-xl text-[#17231D]">
              Academic Resources
            </h1>
            <p className="text-xs text-[#17231D]/65 mt-1">
              CVS · {selectedProgramme?.name || 'All CVS Programmes'} ·{' '}
              {semester === 0 ? 'All Semesters' : `Semester ${semester}`} ·{' '}
              {selectedProgramme?.curriculum || 'UGCF 2022'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowSuggestModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B7930] hover:bg-[#104832] text-white text-xs font-semibold min-h-[44px]"
          >
            <Plus className="w-4 h-4" />
            Suggest Material
          </button>
        </div>

        {/* Programme, Semester & Paper Search Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
          <div>
            <label htmlFor="res-programme" className="block text-[11px] font-medium text-[#17231D]/65 mb-1">
              Programme
            </label>
            <select
              id="res-programme"
              value={programmeId}
              onChange={(e) => setProgrammeId(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-[#17231D]/15 bg-white text-sm"
            >
              <option value="all">All CVS Programmes</option>
              {CVS_PROGRAMMES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.shortName ? `${p.name} (${p.shortName})` : p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="res-semester" className="block text-[11px] font-medium text-[#17231D]/65 mb-1">
              Semester
            </label>
            <select
              id="res-semester"
              value={semester}
              onChange={(e) => setSemester(Number(e.target.value))}
              className="w-full h-11 px-3 rounded-xl border border-[#17231D]/15 bg-white text-sm"
            >
              <option value={0}>All Semesters</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>
                  Semester {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="res-search" className="block text-[11px] font-medium text-[#17231D]/65 mb-1">
              Subject or Paper Code
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-[#17231D]/45 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="res-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search subject or UPC..."
                className="w-full h-11 pl-9 pr-3 rounded-xl border border-[#17231D]/15 bg-white text-sm"
              />
            </div>
          </div>
        </div>

        {/* Material Categories */}
        <div className="mt-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Material categories">
          <button
            type="button"
            onClick={() => setMaterialType('All')}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium min-h-[40px] transition-colors ${
              materialType === 'All'
                ? 'bg-[#17231D] text-white'
                : 'bg-[#F1F5F2] text-[#17231D]/75 hover:text-[#17231D]'
            }`}
          >
            All Types
          </button>
          {MATERIAL_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setMaterialType(type)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium min-h-[40px] transition-colors ${
                materialType === type
                  ? 'bg-[#0B7930] text-white'
                  : 'bg-[#F1F5F2] text-[#17231D]/75 hover:text-[#17231D]'
              }`}
            >
              {type}
            </button>
          ))}
        </div>

        {/* Paper Category Filter */}
        <div className="mt-2.5 flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-[11px] text-[#17231D]/55 shrink-0">Paper:</span>
          {PAPER_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setPaperCategory(cat)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono shrink-0 min-h-[32px] ${
                paperCategory === cat
                  ? 'bg-[#104832] text-white'
                  : 'border border-[#17231D]/12 text-[#17231D]/70'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-white border border-[#0B7930]/30 text-sm text-[#104832] flex items-center justify-between">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback('')}
            aria-label="Dismiss notification"
            className="p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Results List */}
      <section className="bg-white rounded-2xl border border-[#17231D]/10 divide-y divide-[#17231D]/8">
        {filteredResources.map((item) => {
          const isSaved = item.savedBy.includes(user.id);
          return (
            <div key={item.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#F1F5F2] border border-[#17231D]/10 flex items-center justify-center shrink-0 text-[#104832]">
                  <FolderOpen className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-mono text-[#104832] tabular-nums">
                    {item.paperCategory} · {item.paperCode} · Sem {item.semester} · {item.materialType}
                  </div>
                  <h2 className="font-display font-semibold text-base text-[#17231D] mt-0.5">
                    {item.subjectName}
                  </h2>
                  <p className="text-sm text-[#17231D]/70 mt-0.5">{item.title}</p>
                  <p className="text-[11px] text-[#17231D]/55 mt-1">
                    Status: {item.status} · Stored as metadata + Drive link (DU Connect never accesses your personal Google Drive)
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleSave(item.id)}
                  aria-label={isSaved ? `Unsave ${item.title}` : `Save ${item.title}`}
                  className={`h-10 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 ${
                    isSaved
                      ? 'border-[#0B7930] bg-[#0B7930]/10 text-[#104832]'
                      : 'border-[#17231D]/15 text-[#17231D]/75 hover:bg-[#F1F5F2]'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  {isSaved ? 'Saved' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={() => handleReportBroken(item.id)}
                  aria-label={`Report broken link for ${item.title}`}
                  className="h-10 px-3 rounded-xl border border-[#17231D]/15 text-xs font-medium text-[#17231D]/75 hover:bg-[#F1F5F2] inline-flex items-center gap-1.5"
                >
                  <Flag className="w-3.5 h-3.5" />
                  Broken
                </button>
                <a
                  href={item.driveUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="h-10 px-3.5 rounded-xl bg-[#17231D] hover:bg-[#104832] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  Open Drive
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          );
        })}

        {filteredResources.length === 0 && (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-[#17231D]">
              No resources match these academic filters yet.
            </p>
            <p className="text-xs text-[#17231D]/60 max-w-md mx-auto">
              Switch semester or material type to All, or suggest a verified Google Drive link for this subject.
            </p>
            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setSemester(0);
                  setMaterialType('All');
                  setPaperCategory('All');
                  setQuery('');
                }}
                className="px-4 py-2 rounded-xl border border-[#17231D]/15 text-xs font-medium min-h-[40px]"
              >
                Reset Filters
              </button>
              <button
                type="button"
                onClick={() => setShowSuggestModal(true)}
                className="px-4 py-2 rounded-xl bg-[#0B7930] text-white text-xs font-semibold min-h-[40px]"
              >
                Suggest Material
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Suggest Material Modal */}
      {showSuggestModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Suggest Academic Material"
        >
          <div className="bg-white rounded-2xl border border-[#17231D]/10 max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg text-[#17231D]">
                Suggest Study Resource
              </h2>
              <button
                type="button"
                onClick={() => setShowSuggestModal(false)}
                aria-label="Close suggest modal"
                className="p-2 rounded-lg hover:bg-[#F1F5F2]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSuggestSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="sug-subject" className="block text-xs font-medium mb-1">
                  Subject Name
                </label>
                <input
                  id="sug-subject"
                  type="text"
                  value={sugSubject}
                  onChange={(e) => setSugSubject(e.target.value)}
                  placeholder="e.g. Econometrics"
                  className="w-full h-11 px-3 rounded-xl border border-[#17231D]/15 text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label htmlFor="sug-code" className="block text-xs font-medium mb-1">
                    Paper Code
                  </label>
                  <input
                    id="sug-code"
                    type="text"
                    value={sugCode}
                    onChange={(e) => setSugCode(e.target.value)}
                    placeholder="2272103504"
                    className="w-full h-11 px-3 rounded-xl border border-[#17231D]/15 text-sm font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="sug-cat" className="block text-xs font-medium mb-1">
                    Paper Type
                  </label>
                  <select
                    id="sug-cat"
                    value={sugCategory}
                    onChange={(e) => setSugCategory(e.target.value as PaperCategory)}
                    className="w-full h-11 px-2.5 rounded-xl border border-[#17231D]/15 text-sm bg-white"
                  >
                    {['DSC', 'DSE', 'GE', 'SEC', 'VAC', 'AEC'].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="sug-type" className="block text-xs font-medium mb-1">
                    Material
                  </label>
                  <select
                    id="sug-type"
                    value={sugType}
                    onChange={(e) => setSugType(e.target.value as ResourceCategory)}
                    className="w-full h-11 px-2.5 rounded-xl border border-[#17231D]/15 text-sm bg-white"
                  >
                    {MATERIAL_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="sug-title" className="block text-xs font-medium mb-1">
                  Resource Title
                </label>
                <input
                  id="sug-title"
                  type="text"
                  value={sugTitle}
                  onChange={(e) => setSugTitle(e.target.value)}
                  placeholder="e.g. Unit 1–3 Handwritten Notes & PYQ Set"
                  className="w-full h-11 px-3 rounded-xl border border-[#17231D]/15 text-sm"
                />
              </div>
              <div>
                <label htmlFor="sug-url" className="block text-xs font-medium mb-1">
                  Google Drive Share Link
                </label>
                <input
                  id="sug-url"
                  type="url"
                  value={sugUrl}
                  onChange={(e) => setSugUrl(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="w-full h-11 px-3 rounded-xl border border-[#17231D]/15 text-sm"
                />
              </div>
              {sugError && <p className="text-xs text-red-700">{sugError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSuggestModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#17231D]/15 text-sm min-h-[44px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-xl bg-[#0B7930] text-white text-sm font-semibold min-h-[44px]"
                >
                  {busy ? 'Submitting...' : 'Submit for Approval'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
