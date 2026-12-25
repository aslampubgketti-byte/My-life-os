import React, {useEffect, useMemo, useState} from 'react';
import {Eye, FileText, Folder, Pencil, Search, Trash2, Upload} from 'lucide-react';
import {AppDataState, ArchiveCategory, ArchiveFileRecord} from '../types';
import {deleteArchiveBlob, getArchiveBlob, saveArchiveBlob} from '../lib/archiveDb';
import {genId} from '../lib/utils';
import {copy} from '../lib/i18n';
import {Card, ConfirmDialog, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

const ARCHIVE_CATS: {id: ArchiveCategory; uz: string; en: string}[] = [
  {id: 'documents', uz: 'Hujjatlar', en: 'Documents'},
  {id: 'certificates', uz: 'Sertifikatlar', en: 'Certificates'},
  {id: 'study', uz: 'Oʻquv materiallari', en: 'Study materials'},
  {id: 'images', uz: 'Rasmlar', en: 'Images'},
  {id: 'personal', uz: 'Shaxsiy yozuvlar', en: 'Personal records'},
  {id: 'references', uz: 'Muhim manbalar', en: 'References'},
  {id: 'other', uz: 'Boshqa fayllar', en: 'Other files'},
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const PersonalArchiveView: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const t = copy[lang];

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | ArchiveCategory>('all');
  const [folderFilter, setFolderFilter] = useState('all');
  const [quotaInfo, setQuotaInfo] = useState<{usedMB: string; quotaMB: string} | null>(null);
  const [statusMsg, setStatusMsg] = useState('');

  // Edit metadata
  const [editing, setEditing] = useState<ArchiveFileRecord | null>(null);
  const [eName, setEName] = useState('');
  const [eCat, setECat] = useState<ArchiveCategory>('documents');
  const [eFolder, setEFolder] = useState('');
  const [eDesc, setEDesc] = useState('');
  const [eTags, setETags] = useState('');

  // Preview
  const [previewRecord, setPreviewRecord] = useState<ArchiveFileRecord | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (navigator.storage?.estimate) {
      void navigator.storage.estimate().then((est) => {
        if (typeof est.usage === 'number' && typeof est.quota === 'number') {
          setQuotaInfo({
            usedMB: (est.usage / (1024 * 1024)).toFixed(1),
            quotaMB: (est.quota / (1024 * 1024)).toFixed(0),
          });
        }
      });
    }
  }, [state.archiveFiles.length]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const totalBytes = useMemo(() => state.archiveFiles.reduce((s, f) => s + f.sizeBytes, 0), [state.archiveFiles]);
  const folders = useMemo(
    () => Array.from(new Set(state.archiveFiles.map((f) => f.folder).filter(Boolean))),
    [state.archiveFiles],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.archiveFiles
      .filter((f) => catFilter === 'all' || f.category === catFilter)
      .filter((f) => folderFilter === 'all' || f.folder === folderFilter)
      .filter(
        (f) =>
          !q ||
          f.name.toLowerCase().includes(q) ||
          f.description.toLowerCase().includes(q) ||
          f.folder.toLowerCase().includes(q) ||
          f.tags.some((tg) => tg.toLowerCase().includes(q)),
      );
  }, [state.archiveFiles, search, catFilter, folderFilter]);

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setStatusMsg('');
    const maxBytes = 15 * 1024 * 1024; // 15 MB per file practical browser limit

    for (const file of files) {
      const id = genId('arc');
      const now = new Date().toISOString();
      let storageKind: 'indexeddb_blob' | 'metadata_only' = 'metadata_only';
      if (file.size <= maxBytes) {
        const ok = await saveArchiveBlob(id, file);
        if (ok) storageKind = 'indexeddb_blob';
      }
      const autoCat: ArchiveCategory = file.type.startsWith('image/') ? 'images' : 'documents';
      const rec: ArchiveFileRecord = {
        id,
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        category: autoCat,
        folder: lang === 'uz' ? 'Asosiy' : 'General',
        description: '',
        tags: [],
        storageKind,
        importedAt: now,
        updatedAt: now,
      };
      onUpdate((prev) => ({...prev, archiveFiles: [rec, ...prev.archiveFiles]}));
      if (storageKind === 'metadata_only') {
        setStatusMsg(
          lang === 'uz'
            ? `"${file.name}" juda katta (15 MB dan oshiq) — faqat tavsif/meta maʼlumot saqlandi.`
            : `"${file.name}" exceeds 15 MB browser limit — metadata saved only.`,
        );
      }
    }
    e.target.value = '';
  };

  const openEdit = (f: ArchiveFileRecord) => {
    setEditing(f);
    setEName(f.name);
    setECat(f.category);
    setEFolder(f.folder);
    setEDesc(f.description);
    setETags(f.tags.join(', '));
  };

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !eName.trim()) return;
    onUpdate((prev) => ({
      ...prev,
      archiveFiles: prev.archiveFiles.map((f) =>
        f.id === editing.id
          ? {
              ...f,
              name: eName.trim(),
              category: eCat,
              folder: eFolder.trim() || 'General',
              description: eDesc.trim(),
              tags: eTags.split(',').map((x) => x.trim()).filter(Boolean),
              updatedAt: new Date().toISOString(),
            }
          : f,
      ),
    }));
    setEditing(null);
  };

  const openPreview = async (f: ArchiveFileRecord) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPreviewText(null);
    setPreviewRecord(f);
    if (f.storageKind !== 'indexeddb_blob') return;
    const blob = await getArchiveBlob(f.id);
    if (!blob) return;
    if (f.mimeType.startsWith('text/') || f.name.endsWith('.md') || f.name.endsWith('.json')) {
      const text = await blob.text();
      setPreviewText(text.slice(0, 12000));
    } else {
      setPreviewUrl(URL.createObjectURL(blob));
    }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    await deleteArchiveBlob(deleteId);
    onUpdate((prev) => ({...prev, archiveFiles: prev.archiveFiles.filter((f) => f.id !== deleteId)}));
    setDeleteId(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'uz'
              ? 'Hech qanday fayl tashqi serverga yuklanmaydi · Mahalliy IndexedDB saqlash'
              : 'Private local storage · No external uploads'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
            {lang === 'uz' ? 'Shaxsiy arxiv' : 'Personal Archive'}
          </h1>
        </div>
        <label className={`${primaryBtnCls} cursor-pointer`}>
          <Upload className="w-4 h-4" />
          {lang === 'uz' ? 'Fayl qoʻshish' : 'Import files'}
          <input type="file" multiple className="hidden" onChange={(e) => void handleImport(e)} />
        </label>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200">
          {statusMsg}
        </div>
      )}

      {/* Storage Management Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <Card className="p-4">
          <p className="text-xs text-slate-500">{lang === 'uz' ? 'Fayllar soni' : 'Stored files'}</p>
          <p className="text-xl font-bold tabular-nums mt-1">{state.archiveFiles.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">{lang === 'uz' ? 'Arxiv hajmi' : 'Archive size'}</p>
          <p className="text-xl font-bold tabular-nums mt-1">{formatBytes(totalBytes)}</p>
        </Card>
        <Card className="p-4 col-span-2 lg:col-span-1">
          <p className="text-xs text-slate-500">{lang === 'uz' ? 'Brauzer xotirasi' : 'Browser quota'}</p>
          <p className="text-sm font-semibold tabular-nums mt-1">
            {quotaInfo ? `${quotaInfo.usedMB} MB / ${quotaInfo.quotaMB} MB` : '—'}
          </p>
        </Card>
      </div>

      <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.09] text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
        {lang === 'uz'
          ? 'Saqlash tartibi: 15 MB gacha boʻlgan fayllar qurilmangizdagi ilova ichki IndexedDB xotirasida saqlanadi. JSON zaxira nusxasi fayllarning nomi, papkasi va teglarini (meta-maʼlumotlarini) saqlaydi; katta binar fayllarni alohida telefon xotirasida zaxiralang.'
          : 'Storage note: Files up to 15 MB are stored inside local IndexedDB app storage. JSON backups preserve file metadata (names, folders, descriptions, tags), not large binary file blobs.'}
      </div>

      {/* Filters */}
      <Card className="p-4 flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input className={`${inputCls} pl-9`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t.search} />
        </div>
        <select className={`${inputCls} sm:w-44`} value={catFilter} onChange={(e) => setCatFilter(e.target.value as 'all' | ArchiveCategory)}>
          <option value="all">{lang === 'uz' ? 'Barcha turlar' : 'All categories'}</option>
          {ARCHIVE_CATS.map((c) => <option key={c.id} value={c.id}>{lang === 'uz' ? c.uz : c.en}</option>)}
        </select>
        {folders.length > 0 && (
          <select className={`${inputCls} sm:w-36`} value={folderFilter} onChange={(e) => setFolderFilter(e.target.value)}>
            <option value="all">{lang === 'uz' ? 'Barcha papkalar' : 'All folders'}</option>
            {folders.map((fl) => <option key={fl} value={fl}>{fl}</option>)}
          </select>
        )}
      </Card>

      {/* File List */}
      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            title={lang === 'uz' ? 'Arxivda fayllar yoʻq' : 'Archive is empty'}
            description={lang === 'uz' ? 'Sertifikat, hujjat, rasm yoki oʻquv materiallarini saqlang.' : 'Store certificates, documents, images, or study materials.'}
          />
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-white/[0.08]">
            {filtered.map((f) => {
              const cat = ARCHIVE_CATS.find((c) => c.id === f.category);
              return (
                <li key={f.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-white/5 flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4 text-slate-500" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{f.name}</p>
                      <p className="text-[11px] text-slate-500 tabular-nums truncate">
                        {lang === 'uz' ? cat?.uz : cat?.en} · <Folder className="inline w-3 h-3" /> {f.folder} · {formatBytes(f.sizeBytes)} · {f.importedAt.slice(0, 10)}
                        {f.storageKind === 'metadata_only' ? ' · metadata only' : ''}
                      </p>
                      {f.description && <p className="text-xs text-slate-500 truncate mt-0.5">{f.description}</p>}
                    </div>
                  </div>
                  <div className="flex items-center shrink-0">
                    <button type="button" onClick={() => void openPreview(f)} className="p-2 text-slate-500 hover:text-[#159B73] dark:text-[#36C99A] cursor-pointer" aria-label="Preview"><Eye className="w-4 h-4" /></button>
                    <button type="button" onClick={() => openEdit(f)} className="p-2 text-slate-400 hover:text-slate-700 cursor-pointer" aria-label={t.edit}><Pencil className="w-4 h-4" /></button>
                    <button type="button" onClick={() => setDeleteId(f.id)} className="p-2 text-slate-400 hover:text-red-700 cursor-pointer" aria-label={t.delete}><Trash2 className="w-4 h-4" /></button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {/* Edit Metadata Sheet */}
      <Sheet open={Boolean(editing)} title={lang === 'uz' ? 'Fayl maʼlumotlarini tahrirlash' : 'Edit File Metadata'} onClose={() => setEditing(null)}>
        <form onSubmit={saveEdit} className="space-y-3.5">
          <div><label className={labelCls}>{lang === 'uz' ? 'Nomi' : 'File name'} *</label><input className={inputCls} value={eName} onChange={(e) => setEName(e.target.value)} required /></div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Kategoriya' : 'Category'}</label>
              <select className={inputCls} value={eCat} onChange={(e) => setECat(e.target.value as ArchiveCategory)}>
                {ARCHIVE_CATS.map((c) => <option key={c.id} value={c.id}>{lang === 'uz' ? c.uz : c.en}</option>)}
              </select>
            </div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Papka' : 'Folder'}</label><input className={inputCls} value={eFolder} onChange={(e) => setEFolder(e.target.value)} /></div>
          </div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Teglar (vergul bilan)' : 'Tags (comma-separated)'}</label><input className={inputCls} value={eTags} onChange={(e) => setETags(e.target.value)} /></div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Tavsif' : 'Description'}</label><textarea className={`${inputCls} min-h-[64px]`} value={eDesc} onChange={(e) => setEDesc(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setEditing(null)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>

      {/* Preview Sheet */}
      <Sheet open={Boolean(previewRecord)} title={previewRecord?.name ?? ''} onClose={() => setPreviewRecord(null)}>
        {previewRecord && (
          <div className="space-y-3">
            {previewRecord.storageKind === 'metadata_only' ? (
              <p className="text-sm text-slate-500">
                {lang === 'uz' ? 'Bu fayl hajmi sababli faqat tavsif sifatida saqlangan.' : 'Only metadata is stored for this file.'}
              </p>
            ) : previewUrl && previewRecord.mimeType.startsWith('image/') ? (
              <img src={previewUrl} alt={previewRecord.name} className="w-full rounded-xl object-contain max-h-[60dvh]" />
            ) : previewText !== null ? (
              <pre className="p-3 rounded-xl bg-slate-100 dark:bg-black/40 text-xs overflow-auto max-h-[60dvh] whitespace-pre-wrap">{previewText}</pre>
            ) : previewUrl && previewRecord.mimeType === 'application/pdf' ? (
              <iframe title={previewRecord.name} src={previewUrl} className="w-full h-[60dvh] rounded-xl border border-slate-200" />
            ) : (
              <div className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
                <p>{lang === 'uz' ? 'Oldindan koʻrish bu turdagi fayl uchun mavjud emas.' : 'Inline preview is not supported for this file type.'}</p>
                {previewUrl && (
                  <a href={previewUrl} download={previewRecord.name} className={primaryBtnCls}>
                    {lang === 'uz' ? 'Faylni yuklab olish' : 'Download file'}
                  </a>
                )}
              </div>
            )}
          </div>
        )}
      </Sheet>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title={t.delete}
        description={t.confirmDelete}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        destructive
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
