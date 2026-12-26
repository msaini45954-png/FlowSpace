import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Download,
  FileText,
  Image,
  Pencil,
  Plus,
  Search,
  ScanText,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";

import { documentApi } from "../lib/api";
import "./DocumentsPage.css";

const CATEGORIES = [
  { value: "personal", label: "Personal" },
  { value: "identity", label: "Identity" },
  { value: "education", label: "Education" },
  { value: "finance", label: "Finance" },
  { value: "work", label: "Work" },
  { value: "other", label: "Other" },
];

const EMPTY_FORM = {
  title: "",
  description: "",
  category: "personal",
  issue_date: "",
  expiry_date: "",
  file: null,
};

function formatDate(value) {
  if (!value) return "Not provided";

  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) return "Not provided";

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function getExpiryInfo(expiryDate) {
  if (!expiryDate) {
    return { label: "No expiry date", tone: "neutral" };
  }

  const expiry = new Date(`${expiryDate}T00:00:00`);
  const today = new Date();

  today.setHours(0, 0, 0, 0);

  const difference = Math.ceil((expiry.getTime() - today.getTime()) / 86400000);

  if (difference < 0) {
    return { label: "Expired", tone: "expired" };
  }

  if (difference === 0) {
    return { label: "Expires today", tone: "urgent" };
  }

  if (difference <= 30) {
    return {
      label: `Expires in ${difference} days`,
      tone: "upcoming",
    };
  }

  return { label: "Valid", tone: "valid" };
}

function DocumentsPage() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDocument, setEditingDocument] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [downloadingId, setDownloadingId] = useState(null);
  
  const [ocrLoadingId, setOcrLoadingId] = useState(null);
  const [ocrDocument, setOcrDocument] = useState(null);
  const [ocrResult, setOcrResult] = useState(null);

  const [ocrDates, setOcrDates] = useState({
    issue_date: "",
    expiry_date: "",
  });

  const [ocrSaving, setOcrSaving] = useState(false);
  const [ocrError, setOcrError] = useState("");

  async function loadDocuments() {
    setLoading(true);
    setPageError("");

    try {
      const response = await documentApi.getDocuments();

      const documentList = Array.isArray(response)
        ? response
        : response.results || [];

      setDocuments(documentList);
    } catch (error) {
      setPageError(error.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDocuments();
  }, []);

  const filteredDocuments = useMemo(() => {
    return documents.filter((document) => {
      const matchesSearch = [
        document.title,
        document.original_filename,
        document.description,
      ]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(search.toLowerCase()));

      const matchesCategory =
        categoryFilter === "all" || document.category === categoryFilter;

      return matchesSearch && matchesCategory;
    });
  }, [documents, search, categoryFilter]);

  const expiringCount = documents.filter((document) => {
    const info = getExpiryInfo(document.expiry_date);
    return info.tone === "upcoming" || info.tone === "urgent";
  }).length;

  const expiredCount = documents.filter(
    (document) => getExpiryInfo(document.expiry_date).tone === "expired",
  ).length;

  function openCreateModal() {
    setEditingDocument(null);
    setForm({ ...EMPTY_FORM });
    setFormError("");
    setModalOpen(true);
  }

  function openEditModal(document) {
    setEditingDocument(document);

    setForm({
      title: document.title || "",
      description: document.description || "",
      category: document.category || "other",
      issue_date: document.issue_date || "",
      expiry_date: document.expiry_date || "",
      file: null,
    });

    setFormError("");
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;

    setModalOpen(false);
    setEditingDocument(null);
    setForm({ ...EMPTY_FORM });
    setFormError("");
  }

  function updateField(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  async function handleSave(event) {
    event.preventDefault();

    if (!form.title.trim()) {
      setFormError("Document title is required.");
      return;
    }

    if (!editingDocument && !form.file) {
      setFormError("Please select a PDF or image file.");
      return;
    }

    if (
      form.issue_date &&
      form.expiry_date &&
      form.expiry_date < form.issue_date
    ) {
      setFormError("Expiry date cannot be earlier than issue date.");
      return;
    }

    const formData = new FormData();

    formData.append("title", form.title.trim());
    formData.append("description", form.description);
    formData.append("category", form.category);

    if (form.issue_date) {
      formData.append("issue_date", form.issue_date);
    }

    if (form.expiry_date) {
      formData.append("expiry_date", form.expiry_date);
    }

    if (form.file) {
      formData.append("file", form.file);
    }

    setSaving(true);
    setFormError("");

    try {
      if (editingDocument) {
        await documentApi.updateDocument(editingDocument.id, formData);
      } else {
        await documentApi.createDocument(formData);
      }

      setModalOpen(false);
      setEditingDocument(null);
      setForm({ ...EMPTY_FORM });

      await loadDocuments();
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSaving(false);
    }
  }

    async function handleExtractDates(document) {
    setOcrLoadingId(document.id);
    setPageError("");
    setOcrError("");

    try {
      const result = await documentApi.extractDocumentText(
        document.id,
      );

      const suggestions = result.suggestions || {};

      setOcrDocument(document);
      setOcrResult(result);

      setOcrDates({
        issue_date:
          suggestions.issue_date?.value ||
          document.issue_date ||
          "",
        expiry_date:
          suggestions.expiry_date?.value ||
          document.expiry_date ||
          "",
      });
    } catch (error) {
      setPageError(error.message);
    } finally {
      setOcrLoadingId(null);
    }
  }

  function closeOcrModal() {
    if (ocrSaving) return;

    setOcrDocument(null);
    setOcrResult(null);

    setOcrDates({
      issue_date: "",
      expiry_date: "",
    });

    setOcrError("");
  }

  async function handleConfirmOcr() {
    if (
      ocrDates.issue_date &&
      ocrDates.expiry_date &&
      ocrDates.expiry_date < ocrDates.issue_date
    ) {
      setOcrError(
        "Expiry date cannot be earlier than issue date.",
      );
      return;
    }

    setOcrSaving(true);
    setOcrError("");

    try {
      await documentApi.updateDocument(ocrDocument.id, {
        issue_date: ocrDates.issue_date || null,
        expiry_date: ocrDates.expiry_date || null,
      });

      setOcrDocument(null);
      setOcrResult(null);

      setOcrDates({
        issue_date: "",
        expiry_date: "",
      });

      await loadDocuments();
    } catch (error) {
      setOcrError(error.message);
    } finally {
      setOcrSaving(false);
    }
  }

  async function handleDownload(document) {
    setDownloadingId(document.id);
    setPageError("");

    try {
      const blob = await documentApi.downloadDocument(document.id);
      const url = URL.createObjectURL(blob);

      const anchor = window.document.createElement("a");
      anchor.href = url;
      anchor.download = document.original_filename || "flowspace-document";

      window.document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      URL.revokeObjectURL(url);
    } catch (error) {
      setPageError(error.message);
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleDelete(document) {
    const confirmed = window.confirm(
      `Delete "${document.title}"? This will permanently remove its uploaded file.`,
    );

    if (!confirmed) return;

    setPageError("");

    try {
      await documentApi.deleteDocument(document.id);

      setDocuments((current) =>
        current.filter((item) => item.id !== document.id),
      );
    } catch (error) {
      setPageError(error.message);
    }
  }

  function getCategoryLabel(value) {
    return (
      CATEGORIES.find((category) => category.value === value)?.label || "Other"
    );
  }

  function getFileIcon(filename) {
    const extension = filename?.split(".").pop()?.toLowerCase();

    return ["jpg", "jpeg", "png"].includes(extension) ? Image : FileText;
  }

  return (
    <div className="documents-page">
      <div className="page-heading-row">
        <div>
          <div className="date-label">
            <CalendarDays size={14} />
            DOCUMENT WORKSPACE
          </div>

          <h1>My Documents</h1>

          <p>Keep your important files organized and track renewals.</p>
        </div>

        <button className="button-primary" onClick={openCreateModal}>
          <Plus size={17} />
          Upload document
        </button>
      </div>

      <div className="documents-stats">
        <div className="document-stat-card">
          <div className="document-stat-icon document-stat-violet">
            <FileText size={18} />
          </div>
          <div>
            <span>Total documents</span>
            <strong>{documents.length}</strong>
          </div>
        </div>

        <div className="document-stat-card">
          <div className="document-stat-icon document-stat-amber">
            <Clock3 size={18} />
          </div>
          <div>
            <span>Expiring soon</span>
            <strong>{expiringCount}</strong>
          </div>
        </div>

        <div className="document-stat-card">
          <div className="document-stat-icon document-stat-red">
            <AlertCircle size={18} />
          </div>
          <div>
            <span>Expired documents</span>
            <strong>{expiredCount}</strong>
          </div>
        </div>
      </div>

      {pageError && (
        <div className="document-error" role="alert">
          <AlertCircle size={16} />
          {pageError}
        </div>
      )}

      <section className="document-library">
        <div className="document-library-heading">
          <div>
            <h2>All documents</h2>
            <p>Manage your uploaded files in one place.</p>
          </div>
        </div>

        <div className="document-toolbar">
          <label className="document-search">
            <Search size={16} />
            <input
              type="search"
              placeholder="Search documents..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>

          <select
            className="document-category-filter"
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
          >
            <option value="all">All categories</option>
            {CATEGORIES.map((category) => (
              <option key={category.value} value={category.value}>
                {category.label}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="documents-empty-state">Loading your documents...</div>
        ) : filteredDocuments.length === 0 ? (
          <div className="documents-empty-state">
            <div className="documents-empty-icon">
              <UploadCloud size={27} />
            </div>

            <h3>
              {documents.length === 0
                ? "No documents yet"
                : "No matching documents"}
            </h3>

            <p>
              {documents.length === 0
                ? "Upload your first document to start organizing your files."
                : "Try another search or category filter."}
            </p>

            {documents.length === 0 && (
              <button className="button-primary" onClick={openCreateModal}>
                <Plus size={16} />
                Upload your first document
              </button>
            )}
          </div>
        ) : (
          <div className="documents-grid">
            {filteredDocuments.map((document) => {
              const FileIcon = getFileIcon(document.original_filename);
              const expiry = getExpiryInfo(document.expiry_date);

              return (
                <article className="document-card" key={document.id}>
                  <div className="document-card-top">
                    <div className="document-file-icon">
                      <FileIcon size={21} />
                    </div>

                    <span
                      className={`document-status document-status-${expiry.tone}`}
                    >
                      {expiry.label}
                    </span>
                  </div>

                  <div className="document-card-content">
                    <h3 title={document.title}>{document.title}</h3>

                    {document.description && (
                      <p
                        className="document-description"
                        title={document.description}
                      >
                        {document.description}
                      </p>
                    )}

                    <p
                      className="document-filename"
                      title={document.original_filename}
                    >
                      {document.original_filename}
                    </p>

                    <span className="document-category-label">
                      {getCategoryLabel(document.category)}
                    </span>
                  </div>

                  <div className="document-dates">
                    <div>
                      <span>Issue date</span>
                      <strong>{formatDate(document.issue_date)}</strong>
                    </div>

                    <div>
                      <span>Expiry date</span>
                      <strong>{formatDate(document.expiry_date)}</strong>
                    </div>
                  </div>

                  <div className="document-card-actions">
                    <button
                      className="document-action-button document-download-button"
                      onClick={() => handleDownload(document)}
                      disabled={downloadingId === document.id}
                    >
                      <Download size={14} />
                      {downloadingId === document.id
                        ? "Downloading..."
                        : "Download"}
                    </button>

                    <button
                      className="document-action-button document-ocr-button"
                      onClick={() => handleExtractDates(document)}
                      disabled={ocrLoadingId === document.id}
                    >
                    <ScanText size={14} />

                      {ocrLoadingId === document.id
                        ? "Scanning..."
                        : "Extract dates"}
                    </button>

                    <button
                      className="document-icon-action"
                      title="Edit document"
                      aria-label="Edit document"
                      onClick={() => openEditModal(document)}
                    >
                      <Pencil size={15} />
                    </button>

                    <button
                      className="document-icon-action document-delete-action"
                      title="Delete document"
                      aria-label="Delete document"
                      onClick={() => handleDelete(document)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {modalOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <section
            className="document-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="document-modal-title"
          >
            <div className="modal-heading">
              <div>
                <span className="eyebrow">DOCUMENT LIBRARY</span>
                <h2 id="document-modal-title">
                  {editingDocument ? "Edit document" : "Upload document"}
                </h2>
              </div>

              <button
                className="icon-button"
                onClick={closeModal}
                disabled={saving}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleSave}>
              <label className="form-field">
                Document title *
                <input
                  type="text"
                  maxLength={200}
                  placeholder="e.g. Identity document"
                  value={form.title}
                  onChange={(event) => updateField("title", event.target.value)}
                  required
                />
              </label>

              <label className="form-field">
                Description
                <input
                  type="text"
                  placeholder="Add a short description"
                  value={form.description}
                  onChange={(event) =>
                    updateField("description", event.target.value)
                  }
                />
              </label>

              <div className="form-field">
                Category
                <select
                  value={form.category}
                  onChange={(event) =>
                    updateField("category", event.target.value)
                  }
                >
                  {CATEGORIES.map((category) => (
                    <option key={category.value} value={category.value}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-grid">
                <label className="form-field">
                  Issue date
                  <input
                    type="date"
                    value={form.issue_date}
                    onChange={(event) =>
                      updateField("issue_date", event.target.value)
                    }
                  />
                </label>

                <label className="form-field">
                  Expiry date
                  <input
                    type="date"
                    value={form.expiry_date}
                    min={form.issue_date || undefined}
                    onChange={(event) =>
                      updateField("expiry_date", event.target.value)
                    }
                  />
                </label>
              </div>

              <label className="form-field">
                {editingDocument
                  ? "Replace file (optional)"
                  : "Choose document *"}

                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  required={!editingDocument}
                  onChange={(event) =>
                    updateField("file", event.target.files?.[0] || null)
                  }
                />

                <span className="document-file-hint">
                  PDF, JPG or PNG. Maximum size: 10 MB.
                </span>

                {form.file && (
                  <span className="document-selected-file">
                    {form.file.name}
                  </span>
                )}

                {editingDocument && !form.file && (
                  <span className="document-file-hint">
                    Current file: {editingDocument.original_filename}
                  </span>
                )}
              </label>

              {formError && (
                <div className="document-form-error" role="alert">
                  <AlertCircle size={15} />
                  {formError}
                </div>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="button-secondary"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="button-primary"
                  disabled={saving}
                >
                  <UploadCloud size={16} />
                  {saving
                    ? "Saving..."
                    : editingDocument
                      ? "Save changes"
                      : "Upload document"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

            {ocrDocument && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeOcrModal();
            }
          }}
        >
          <section
            className="document-modal ocr-review-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ocr-modal-title"
          >
            <div className="modal-heading">
              <div>
                <span className="eyebrow">
                  DOCUMENT INTELLIGENCE
                </span>

                <h2 id="ocr-modal-title">
                  Review extracted dates
                </h2>
              </div>

              <button
                className="icon-button"
                onClick={closeOcrModal}
                disabled={ocrSaving}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>

            <p className="ocr-review-intro">
              Review the dates extracted from{" "}
              <strong>{ocrDocument.title}</strong>.
              OCR results may contain errors. Nothing will
              be saved until you confirm.
            </p>

            {ocrResult?.truncated && (
              <div className="ocr-review-note">
                Only {ocrResult.pages_processed} of{" "}
                {ocrResult.total_pages} PDF pages were processed.
              </div>
            )}

            <div className="ocr-review-field">
              <label className="form-field">
                Issue date

                <input
                  type="date"
                  value={ocrDates.issue_date}
                  onChange={(event) =>
                    setOcrDates((current) => ({
                      ...current,
                      issue_date: event.target.value,
                    }))
                  }
                />
              </label>

              <p className="ocr-detection-info">
                {ocrResult?.suggestions?.issue_date
                  ? `Detected label: ${ocrResult.suggestions.issue_date.label}`
                  : "No labelled issue date detected. You can enter or review the date manually."}
              </p>
            </div>

            <div className="ocr-review-field">
              <label className="form-field">
                Expiry date

                <input
                  type="date"
                  value={ocrDates.expiry_date}
                  min={ocrDates.issue_date || undefined}
                  onChange={(event) =>
                    setOcrDates((current) => ({
                      ...current,
                      expiry_date: event.target.value,
                    }))
                  }
                />
              </label>

              <p className="ocr-detection-info">
                {ocrResult?.suggestions?.expiry_date
                  ? `Detected label: ${ocrResult.suggestions.expiry_date.label}`
                  : "No labelled expiry date detected. You can enter or review the date manually."}
              </p>
            </div>

            {ocrError && (
              <div className="document-form-error" role="alert">
                <AlertCircle size={15} />
                {ocrError}
              </div>
            )}

            <div className="ocr-review-note">
              Your original uploaded file will remain unchanged.
              Only the dates you confirm will be updated.
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="button-secondary"
                onClick={closeOcrModal}
                disabled={ocrSaving}
              >
                Cancel
              </button>

              <button
                type="button"
                className="button-primary"
                onClick={handleConfirmOcr}
                disabled={ocrSaving}
              >
                <CheckCircle2 size={16} />

                {ocrSaving
                  ? "Saving dates..."
                  : "Confirm & Save"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default DocumentsPage;
