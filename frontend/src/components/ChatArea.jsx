import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Sparkles, ChevronDown, ChevronUp, BookOpen, AlertCircle, FileText, HelpCircle } from 'lucide-react';
import { queryChat } from '../services/api';

export default function ChatArea({ hasReadyDocs }) {
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      sender: 'assistant',
      text: 'Hello! I am your RAG Knowledge Assistant. Ask me anything about your uploaded documents, and I will cite the exact files and page numbers in my response.',
      sources: [],
    },
  ]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expandedSources, setExpandedSources] = useState({});

  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const toggleSources = (msgId) => {
    setExpandedSources((prev) => ({
      ...prev,
      [msgId]: !prev[msgId],
    }));
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmedQuestion = question.trim();
    if (!trimmedQuestion || loading) return;

    setError('');
    const userMsgId = `user-${Date.now()}`;
    const assistantMsgId = `assistant-${Date.now()}`;

    // Append user message
    const newMessages = [
      ...messages,
      {
        id: userMsgId,
        sender: 'user',
        text: trimmedQuestion,
      },
    ];

    setMessages(newMessages);
    setQuestion('');
    setLoading(true);

    try {
      const response = await queryChat(trimmedQuestion);

      setMessages([
        ...newMessages,
        {
          id: assistantMsgId,
          sender: 'assistant',
          text: response.answer,
          sources: response.sources || [],
        },
      ]);
      // Default expand sources if available
      if (response.sources && response.sources.length > 0) {
        setExpandedSources((prev) => ({ ...prev, [assistantMsgId]: true }));
      }
    } catch (err) {
      setError(err.message || 'Failed to get answer from assistant.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="chat-area">
      {/* Header */}
      <div className="chat-header">
        <div className="chat-title-box">
          <Sparkles size={20} className="text-primary" />
          <h2 className="chat-title">AI RAG Assistant</h2>
        </div>
        <div className="model-badge">GPT-4o-mini + Gemini Vector Search</div>
      </div>

      {/* Messages View */}
      <div className="chat-messages">
        {!hasReadyDocs ? (
          <div className="chat-welcome">
            <div className="chat-welcome-icon">
              <FileText size={32} />
            </div>
            <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.35rem', fontWeight: 700, marginBottom: '0.5rem' }}>
              Upload Your First Document
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', maxWidth: '420px', lineHeight: 1.6 }}>
              To start asking questions, select or drag a PDF, DOCX, TXT, or MD file into the sidebar on the left.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className={`message-wrapper ${msg.sender}`}>
              <div className={`message-avatar ${msg.sender}`}>
                {msg.sender === 'assistant' ? <Bot size={20} /> : <User size={20} />}
              </div>

              <div className="message-content-box">
                <div className="message-bubble">{msg.text}</div>

                {/* Sources Accordion */}
                {msg.sender === 'assistant' && msg.sources && msg.sources.length > 0 && (
                  <div className="sources-card">
                    <div className="sources-header" onClick={() => toggleSources(msg.id)}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <BookOpen size={14} />
                        <span>Sources & Citations ({msg.sources.length})</span>
                      </div>
                      {expandedSources[msg.id] ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </div>

                    {expandedSources[msg.id] && (
                      <div className="sources-list">
                        {msg.sources.map((src, idx) => (
                          <div className="source-item" key={idx}>
                            <div className="source-meta">
                              <FileText size={12} />
                              <span>{src.file_name}</span>
                              {src.page && <span>• Page {src.page}</span>}
                            </div>
                            <p className="source-excerpt">"{src.excerpt}"</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {loading && (
          <div className="message-wrapper assistant">
            <div className="message-avatar assistant">
              <Bot size={20} />
            </div>
            <div className="message-content-box">
              <div className="message-bubble" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <span className="spinner"></span>
                <span>Searching vectors & generating response...</span>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="alert-banner alert-error" style={{ marginTop: '0.5rem' }}>
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Bar */}
      <div className="chat-input-wrapper">
        <form className="chat-input-form" onSubmit={handleSend}>
          <input
            type="text"
            className="chat-input"
            placeholder={
              hasReadyDocs
                ? "Ask a question about your uploaded documents..."
                : "Upload a document in the left sidebar to enable chat..."
            }
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={!hasReadyDocs || loading}
          />
          <button
            type="submit"
            className="btn-send"
            disabled={!hasReadyDocs || !question.trim() || loading}
            title="Send question"
          >
            <Send size={18} />
          </button>
        </form>
      </div>
    </div>
  );
}
