import React, { useState, useRef } from 'react';
import { UploadCloud, FileText, Trash2, CheckCircle2, AlertCircle, Loader2, Sparkles, Folder } from 'lucide-react';
import { uploadDocument, deleteDocument } from '../services/api';

export default function Sidebar({ documents, loadingDocs, onRefreshDocs }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
      setError('');
      setSuccess('');
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setSelectedFile(e.dataTransfer.files[0]);
      setError('');
      setSuccess('');
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    setError('');
    setSuccess('');
    setUploading(true);

    try {
      await uploadDocument(selectedFile);
      setSuccess(`'${selectedFile.name}' uploaded & processed successfully!`);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      onRefreshDocs();

      // Clear success notification after 3 seconds
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'File upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (docId, fileName) => {
    if (deletingId) return;

    setError('');
    setSuccess('');
    setDeletingId(docId);

    try {
      await deleteDocument(docId);
      setSuccess(`'${fileName}' deleted successfully.`);
      onRefreshDocs();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to delete document.');
    } finally {
      setDeletingId(null);
    }
  };

  const getFileIconText = (fileType) => {
    switch (fileType?.toLowerCase()) {
      case 'pdf': return 'PDF';
      case 'docx': return 'DOC';
      case 'txt': return 'TXT';
      case 'md': return 'MD';
      default: return 'FILE';
    }
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <h2 className="sidebar-title">
          <Folder size={18} className="text-primary" />
          <span>Document Vault</span>
        </h2>
      </div>

      {error && (
        <div className="alert-banner alert-error" style={{ margin: '0.85rem 1.25rem 0' }}>
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="alert-banner alert-success" style={{ margin: '0.85rem 1.25rem 0' }}>
          <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{success}</span>
        </div>
      )}

      {/* Upload Zone */}
      <div
        className={`upload-box ${isDragging ? 'dragging' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        <input
          type="file"
          ref={fileInputRef}
          className="file-input-hidden"
          accept=".pdf,.txt,.docx,.md"
          onChange={handleFileChange}
        />
        <div className="upload-icon">
          <UploadCloud size={22} />
        </div>
        <p className="upload-text">
          {selectedFile ? selectedFile.name : 'Click or drag file to upload'}
        </p>
        <p className="upload-hint">Supports PDF, DOCX, TXT, MD (max 10 MB)</p>
      </div>

      {selectedFile && (
        <button
          type="button"
          className="upload-btn-submit"
          onClick={handleUpload}
          disabled={uploading}
        >
          {uploading ? (
            <>
              <Loader2 size={16} className="spinner" />
              <span>Embedding into Pinecone...</span>
            </>
          ) : (
            <>
              <Sparkles size={16} />
              <span>Process & Embed File</span>
            </>
          )}
        </button>
      )}

      {/* Documents List */}
      <div className="documents-section">
        <div className="section-label">
          <span>Uploaded Files</span>
          <span className="doc-count-badge">{documents.length}</span>
        </div>

        <div className="documents-list">
          {loadingDocs ? (
            <div className="empty-docs-text">
              <Loader2 size={20} className="spinner" style={{ margin: '0 auto 0.5rem' }} />
              <span>Loading documents...</span>
            </div>
          ) : documents.length === 0 ? (
            <div className="empty-docs-text">
              <FileText size={28} style={{ margin: '0 auto 0.5rem', opacity: 0.4 }} />
              <p>No documents uploaded yet.</p>
              <p style={{ fontSize: '0.75rem', marginTop: '0.25rem' }}>Upload a file above to begin.</p>
            </div>
          ) : (
            documents.map((doc) => (
              <div className="document-item" key={doc.id}>
                <div className="doc-info">
                  <div className="doc-type-icon">{getFileIconText(doc.file_type)}</div>
                  <div className="doc-text">
                    <p className="doc-name" title={doc.original_filename}>
                      {doc.original_filename}
                    </p>
                    <div className="doc-status-row">
                      <span className={`status-tag status-${doc.status}`}>
                        {doc.status}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  className="btn-doc-delete"
                  title="Delete file and clean up vectors"
                  onClick={() => handleDelete(doc.id, doc.original_filename)}
                  disabled={deletingId === doc.id}
                >
                  {deletingId === doc.id ? (
                    <Loader2 size={15} className="spinner" />
                  ) : (
                    <Trash2 size={15} />
                  )}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </aside>
  );
}
