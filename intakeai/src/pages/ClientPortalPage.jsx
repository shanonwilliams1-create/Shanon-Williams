import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';

const STATUS_STEPS = [
  { key: 'new',        label: 'Intake Received',        desc: 'Your information has been received.' },
  { key: 'read',       label: 'Under Review',           desc: 'An attorney is reviewing your case.' },
  { key: 'contacted',  label: 'Attorney Reached Out',   desc: 'A team member has been in touch.' },
  { key: 'qualified',  label: 'Consultation Scheduled', desc: 'Your consultation is booked.' },
  { key: 'booked',     label: 'Client Engaged',         desc: 'You are now a client of the firm.' },
];

function StepTracker({ currentStatus }) {
  const stepIdx  = STATUS_STEPS.findIndex(s => s.key === currentStatus);
  const activeIdx = stepIdx >= 0 ? stepIdx : 0;
  return (
    <div className="relative">
      <div className="absolute top-5 left-5 right-5 h-0.5 bg-gray-200" style={{ zIndex: 0 }} />
      <div className="absolute top-5 left-5 h-0.5 bg-violet-500 transition-all"
        style={{ zIndex: 0, width: activeIdx === 0 ? '0%' : `${(activeIdx / (STATUS_STEPS.length - 1)) * 100}%` }} />
      <div className="relative flex justify-between" style={{ zIndex: 1 }}>
        {STATUS_STEPS.map((step, i) => {
          const done    = i < activeIdx;
          const current = i === activeIdx;
          return (
            <div key={step.key} className="flex flex-col items-center gap-2" style={{ width: `${100 / STATUS_STEPS.length}%` }}>
              <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all ${
                done    ? 'bg-violet-600 border-violet-600 text-white' :
                current ? 'bg-white border-violet-600 text-violet-600' :
                          'bg-white border-gray-200 text-gray-300'
              }`}>
                {done
                  ? <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>
                  : <span className="text-xs font-bold">{i + 1}</span>}
              </div>
              <span className={`text-xs text-center font-medium leading-tight ${current ? 'text-violet-700' : done ? 'text-gray-600' : 'text-gray-300'}`}>
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DocumentUpload({ accessToken }) {
  const fileRef                     = useRef(null);
  const [docs, setDocs]             = useState([]);
  const [docsLoading, setDocsLoading] = useState(true);
  const [uploading, setUploading]   = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');
  const [dragOver, setDragOver]     = useState(false);

  const loadDocs = () => {
    fetch(`/api/portal/${accessToken}/documents`)
      .then(r => r.json())
      .then(d => setDocs(d.documents || []))
      .catch(() => {})
      .finally(() => setDocsLoading(false));
  };

  useEffect(() => { loadDocs(); }, []);

  const upload = async (file) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { setUploadError('File must be under 10 MB.'); return; }
    setUploading(true);
    setUploadError('');
    setUploadSuccess('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res  = await fetch(`/api/portal/${accessToken}/upload`, { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setUploadSuccess(`"${file.name}" uploaded successfully.`);
      loadDocs();
      if (fileRef.current) fileRef.current.value = '';
    } catch (e) {
      setUploadError(e.message);
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) upload(file);
  };

  const fmtSize = (bytes) => bytes < 1024 * 1024 ? `${(bytes/1024).toFixed(1)} KB` : `${(bytes/1024/1024).toFixed(1)} MB`;

  const FILE_ICONS = {
    'application/pdf': '📄',
    'image/jpeg': '🖼️', 'image/png': '🖼️', 'image/webp': '🖼️', 'image/heic': '🖼️',
    'application/msword': '📝',
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <h2 className="text-sm font-bold text-gray-700 mb-4">📎 Documents</h2>

      {/* Drop zone */}
      <div
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => fileRef.current?.click()}
        className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all mb-4 ${
          dragOver ? 'border-violet-400 bg-violet-50' : 'border-gray-200 hover:border-violet-300 hover:bg-violet-50/40'
        } ${uploading ? 'opacity-50 pointer-events-none' : ''}`}
      >
        <input ref={fileRef} type="file" className="hidden"
          accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png,.webp,.heic"
          onChange={e => upload(e.target.files[0])} />
        {uploading ? (
          <div className="flex flex-col items-center gap-2">
            <div className="w-6 h-6 border-2 border-violet-600 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm text-violet-600 font-medium">Uploading…</p>
          </div>
        ) : (
          <>
            <div className="text-3xl mb-2">⬆️</div>
            <p className="text-sm font-semibold text-gray-700">Tap to upload or drag a file here</p>
            <p className="text-xs text-gray-400 mt-1">PDF, Word, images · Max 10 MB</p>
          </>
        )}
      </div>

      {uploadError && (
        <div className="mb-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-2.5">{uploadError}</div>
      )}
      {uploadSuccess && (
        <div className="mb-3 bg-green-50 border border-green-200 text-green-700 text-sm rounded-xl px-4 py-2.5">{uploadSuccess}</div>
      )}

      {/* Document list */}
      {docsLoading ? (
        <p className="text-xs text-gray-400 text-center py-4">Loading documents…</p>
      ) : docs.length === 0 ? (
        <p className="text-xs text-gray-400 text-center py-4">No documents uploaded yet.</p>
      ) : (
        <div className="space-y-2">
          {docs.map(doc => (
            <div key={doc.id} className="flex items-center gap-3 bg-gray-50 rounded-xl p-3">
              <span className="text-xl shrink-0">{FILE_ICONS[doc.mime_type] || '📎'}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-800 truncate">{doc.original_name}</p>
                <p className="text-xs text-gray-400">
                  {fmtSize(doc.size_bytes)} · {doc.uploaded_by === 'client' ? 'You' : 'Firm'} · {new Date(doc.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ClientPortalPage() {
  const { accessToken } = useParams();
  const [portal, setPortal]   = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  useEffect(() => {
    fetch(`/api/portal/${accessToken}`)
      .then(r => r.json())
      .then(data => {
        if (data.portal) setPortal(data.portal);
        else setError(data.error || 'Unable to load portal.');
      })
      .catch(() => setError('Network error. Please try again.'))
      .finally(() => setLoading(false));
  }, [accessToken]);

  const NOTE_ICONS = {
    created: '🟢', status_change: '🔄', note: '📝', score: '🎯',
    assignment: '👤', outreach: '📤', followup: '🔔',
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-violet-50 to-white flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-violet-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-violet-50 to-white flex items-center justify-center p-6">
        <div className="text-center max-w-sm bg-white rounded-2xl shadow border border-gray-100 p-10">
          <div className="text-5xl mb-4">🔒</div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">Link Unavailable</h1>
          <p className="text-gray-500 text-sm">{error}</p>
          <p className="text-gray-400 text-xs mt-4">If you believe this is an error, please contact the firm directly.</p>
        </div>
      </div>
    );
  }

  const isClosed   = ['closed','not_interested','lost'].includes(portal.status);
  const currentStep = STATUS_STEPS.find(s => s.key === portal.status);

  return (
    <div className="min-h-screen bg-gradient-to-b from-violet-50 to-white py-10 px-4">
      <div className="max-w-lg mx-auto space-y-5">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-violet-600 rounded-2xl mb-4 shadow-lg shadow-violet-200">
            <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Case Status</h1>
          {portal.label && <p className="text-sm text-gray-500 mt-1">{portal.label}</p>}
        </div>

        {/* Case info card */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <p className="text-lg font-bold text-gray-900">{portal.caller_name || 'Your Case'}</p>
              {portal.case_type && <p className="text-sm text-gray-500 mt-0.5">{portal.case_type}{portal.caller_state ? ` · ${portal.caller_state}` : ''}</p>}
            </div>
            {!isClosed && (
              <span className="shrink-0 text-xs px-3 py-1.5 bg-violet-100 text-violet-700 font-semibold rounded-full">
                {currentStep?.label || portal.status_label || 'In Progress'}
              </span>
            )}
          </div>

          {!isClosed && (
            <div className="mb-5">
              <StepTracker currentStatus={portal.status} />
            </div>
          )}

          {isClosed && (
            <div className="bg-gray-50 rounded-xl p-4 mb-4 text-center">
              <p className="text-sm font-semibold text-gray-600">{portal.status_label || 'Matter Closed'}</p>
            </div>
          )}

          {currentStep && !isClosed && (
            <div className="bg-violet-50 rounded-xl p-3 text-sm text-violet-800">
              <strong>Next:</strong> {currentStep.desc}
            </div>
          )}
        </div>

        {/* Assigned attorney */}
        {portal.attorney_name && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex items-center gap-4">
            <div className="w-11 h-11 rounded-full bg-violet-100 flex items-center justify-center text-violet-700 font-bold text-lg shrink-0">
              {portal.attorney_name.charAt(0)}
            </div>
            <div>
              <p className="text-xs text-gray-400 mb-0.5">Assigned Attorney</p>
              <p className="font-semibold text-gray-900">{portal.attorney_name}</p>
            </div>
          </div>
        )}

        {/* Document upload */}
        <DocumentUpload accessToken={accessToken} />

        {/* Updates / client-visible notes */}
        {portal.notes && portal.notes.length > 0 && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <h2 className="text-sm font-bold text-gray-700 mb-4">Updates from the Firm</h2>
            <div className="space-y-3">
              {portal.notes.map((note, i) => (
                <div key={i} className="flex gap-3 items-start">
                  <span className="text-lg shrink-0">{NOTE_ICONS[note.note_type] || '📌'}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-800">{note.body}</p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {note.attorney_name ? `${note.attorney_name} · ` : ''}
                      {new Date(note.created_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer */}
        <p className="text-center text-xs text-gray-400 pb-4">
          This is a secure view of your case. Do not share this link with others.
          For questions, contact the firm directly.
        </p>
      </div>
    </div>
  );
}
