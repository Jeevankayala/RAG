import React, { useState, useEffect, useCallback } from 'react';
import { Sparkles, LogOut, RefreshCw } from 'lucide-react';
import Sidebar from './Sidebar';
import ChatArea from './ChatArea';
import { fetchDocuments } from '../services/api';

export default function Dashboard({ user, onLogout }) {
  const username = user?.username || 'User';
  const [documents, setDocuments] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(true);

  const loadUserDocuments = useCallback(async () => {
    setLoadingDocs(true);
    try {
      const data = await fetchDocuments();
      setDocuments(data || []);
    } catch (err) {
      console.error('Failed to load documents:', err);
    } finally {
      setLoadingDocs(false);
    }
  }, []);

  useEffect(() => {
    loadUserDocuments();
  }, [loadUserDocuments]);

  const hasReadyDocs = documents.some((doc) => doc.status === 'ready');

  return (
    <div className="dashboard-container">
      {/* Top Navbar */}
      <nav className="navbar">
        <div className="nav-brand">
          <div className="nav-logo-icon">
            <Sparkles size={20} color="#ffffff" />
          </div>
          <span className="nav-title">NexusRAG</span>
        </div>

        <div className="nav-user-profile">
          <div className="user-badge">
            <div className="user-avatar">{username.charAt(0)}</div>
            <span className="user-name">{username}</span>
          </div>

          <button type="button" className="btn-logout" onClick={onLogout}>
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      </nav>

      {/* Main Workspace: Sidebar + Chat Area */}
      <div className="workspace-layout">
        <Sidebar
          documents={documents}
          loadingDocs={loadingDocs}
          onRefreshDocs={loadUserDocuments}
        />
        <ChatArea hasReadyDocs={hasReadyDocs} />
      </div>
    </div>
  );
}
