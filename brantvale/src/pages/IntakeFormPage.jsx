import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';

export default function IntakeFormPage() {
  const { clientToken, slug } = useParams();
  const [form, setForm]           = useState(null);
  const [loading, setLoading]     = useState(true);
  const [answers, setAnswers]     = useState({});
  const [errors, setErrors]       = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted]  = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [notFound, setNotFound]    = useState(false);

  useEffect(() => {
    fetch(`/api/intake/${clientToken}/${slug}`)
      .then(r => r.json())
      .then(data => {
        if (data.form) { setForm(data.form); } else { setNotFound(true); }
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [clientToken, slug]);

  const handleChange = (fieldId, value) => {
    setAnswers(prev => ({ ...prev, [fieldId]: value }));
    setErrors(prev => prev.filter(e => e.field !== fieldId));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErrors([]);
    try {
      const res = await fetch(`/api/intake/${clientToken}/${slug}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.errors) { setErrors(data.errors); }
        else { setErrors([{ field: '_global', message: data.error || 'Submission failed. Please try again.' }]); }
        return;
      }
      setSuccessMsg(data.message || 'Thank you! We will be in touch shortly.');
      setSubmitted(true);
    } catch {
      setErrors([{ field: '_global', message: 'Network error. Please try again.' }]);
    } finally {
      setSubmitting(false);
    }
  };

  const renderField = (field) => {
    const err = errors.find(e => e.field === field.id);
    const baseClass = `w-full border rounded-lg px-3 py-2.5 text-sm transition focus:outline-none focus:ring-2 focus:ring-violet-400 ${
      err ? 'border-red-400 bg-red-50' : 'border-gray-200 bg-white'
    }`;

    switch (field.type) {
      case 'textarea':
        return (
          <textarea
            id={field.id}
            rows={4}
            value={answers[field.id] || ''}
            onChange={e => handleChange(field.id, e.target.value)}
            placeholder={field.placeholder || ''}
            className={baseClass + ' resize-none'}
            required={field.required}
          />
        );
      case 'select':
        return (
          <select
            id={field.id}
            value={answers[field.id] || ''}
            onChange={e => handleChange(field.id, e.target.value)}
            className={baseClass}
            required={field.required}
          >
            <option value="">Select…</option>
            {(field.options || []).map(opt => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        );
      case 'checkbox':
        return (
          <label className="flex items-center gap-3 cursor-pointer group">
            <input
              type="checkbox"
              id={field.id}
              checked={!!answers[field.id]}
              onChange={e => handleChange(field.id, e.target.checked)}
              className="w-4 h-4 accent-violet-600"
            />
            <span className="text-sm text-gray-700 group-hover:text-gray-900">{field.placeholder || field.label}</span>
          </label>
        );
      default:
        return (
          <input
            type={field.type || 'text'}
            id={field.id}
            value={answers[field.id] || ''}
            onChange={e => handleChange(field.id, e.target.value)}
            placeholder={field.placeholder || ''}
            className={baseClass}
            required={field.required}
          />
        );
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-violet-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="text-center max-w-md">
          <div className="text-5xl mb-4">😕</div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">Form Not Found</h1>
          <p className="text-gray-500">This intake form doesn't exist or is no longer accepting submissions.</p>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="text-center max-w-md bg-white rounded-2xl shadow-sm border border-gray-100 p-10">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-5">
            <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">Submitted!</h1>
          <p className="text-gray-500">{successMsg}</p>
        </div>
      </div>
    );
  }

  const sections = Array.isArray(form.sections) ? form.sections : [];
  const globalErr = errors.find(e => e.field === '_global');

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-xl mx-auto">
        {/* Header */}
        <div className="mb-8 text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 bg-violet-600 rounded-xl mb-4">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">{form.name}</h1>
          {form.description && <p className="text-gray-500 mt-2">{form.description}</p>}
        </div>

        {globalErr && (
          <div className="mb-5 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
            {globalErr.message}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          {sections.map(section => (
            <div key={section.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              {section.title && (
                <div className="px-6 py-4 border-b border-gray-50 bg-gray-50/50">
                  <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wide">{section.title}</h2>
                </div>
              )}
              <div className="p-6 space-y-5">
                {(section.fields || []).map(field => {
                  const err = errors.find(e => e.field === field.id);
                  return (
                    <div key={field.id}>
                      {field.type !== 'checkbox' && (
                        <label htmlFor={field.id} className="block text-sm font-semibold text-gray-700 mb-1.5">
                          {field.label}
                          {field.required && <span className="text-red-500 ml-1">*</span>}
                        </label>
                      )}
                      {renderField(field)}
                      {err && <p className="text-xs text-red-500 mt-1">{err.message}</p>}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 bg-violet-600 text-white font-bold text-sm rounded-xl hover:bg-violet-700 disabled:opacity-50 transition-all shadow-sm"
          >
            {submitting ? 'Submitting…' : 'Submit'}
          </button>

          <p className="text-center text-xs text-gray-400">
            Your information is kept confidential and secure.
          </p>
        </form>
      </div>
    </div>
  );
}
