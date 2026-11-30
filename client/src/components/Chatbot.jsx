import React, { useState, useRef, useEffect } from 'react';
import './Chatbot.css';

const Chatbot = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [thinkingSeconds, setThinkingSeconds] = useState(0);
  const thinkingTimer = useRef(null);
  const [error, setError] = useState(null);
  const messagesEndRef = useRef(null);

  const CHATBOT_API = 'http://localhost:5001';
  const USER_ID = useRef('user_' + Date.now()).current;
  const SESSION_ID = sessionStorage.getItem('sessionId') || 'session_' + Date.now();

  useEffect(() => {
    return () => clearInterval(thinkingTimer.current);
  }, []);

  useEffect(() => {
    sessionStorage.setItem('sessionId', SESSION_ID);
    // Auto-scroll to latest message
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, SESSION_ID]);

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userMessage = input.trim();
    const newMessage = { role: 'user', content: userMessage };
    setMessages(prev => [...prev, newMessage]);
    setInput('');
    setLoading(true);
    setThinkingSeconds(0);
    thinkingTimer.current = setInterval(() => setThinkingSeconds(s => s + 1), 1000);
    setError(null);

    try {
      const response = await fetch(`${CHATBOT_API}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMessage,
          user_id: USER_ID,
          session_id: SESSION_ID,
        }),
      });

      const data = await response.json();
      
      if (data.status === 'success') {
        setMessages(prev => [
          ...prev,
          { role: 'assistant', content: data.response },
        ]);
        // Notify the rest of the app to refresh the cart
        if (data.cart_updated || /added|removed|cart/i.test(data.response)) {
          window.dispatchEvent(new Event('cart-updated'));
        }
      } else {
        setError('Failed to get response');
        setMessages(prev => [
          ...prev,
          {
            role: 'assistant',
            content: 'Sorry, I encountered an error. Please try again.',
          },
        ]);
      }
    } catch (error) {
      console.error('Chatbot error:', error);
      setError('Connection error');
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content:
            'Sorry, I\'m having trouble connecting. Please make sure the chatbot service is running on port 5001.',
        },
      ]);
    }

    setLoading(false);
    clearInterval(thinkingTimer.current);
  };

  const handleClearChat = async () => {
    try {
      await fetch(`${CHATBOT_API}/history`, { method: 'DELETE' });
      setMessages([]);
      setError(null);
    } catch (error) {
      console.error('Error clearing chat:', error);
    }
  };

  return (
    <div className="chatbot-container">
      {/* Floating Chat Button */}
      <button
        className="chatbot-toggle"
        onClick={() => setIsOpen(!isOpen)}
        title={isOpen ? 'Close chat' : 'Open chat'}
        aria-label="Toggle chatbot"
      >
        {isOpen ? '✕' : '💬'}
      </button>

      {/* Chat Window */}
      {isOpen && (
        <div className="chatbot-window">
          {/* Header */}
          <div className="chatbot-header">
            <div className="chatbot-header-content">
              <h3>🛍️ ShopEase Assistant</h3>
              <p>Ask me anything about our products!</p>
            </div>
            <div className="chatbot-header-actions">
              {messages.length > 0 && (
                <button
                  className="chatbot-clear-btn"
                  onClick={handleClearChat}
                  title="Clear chat"
                >
                  🗑️
                </button>
              )}
              <button
                className="chatbot-close-btn"
                onClick={() => setIsOpen(false)}
                title="Close chat"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div className="chatbot-messages">
            {messages.length === 0 && (
              <div className="chatbot-welcome">
                <div className="welcome-icon">👋</div>
                <div className="welcome-text">
                  <p>Welcome to ShopEase!</p>
                  <p>I'm here to help you find the perfect products, answer questions about pricing, and assist with your shopping experience.</p>
                </div>
              </div>
            )}

            {messages.map((msg, idx) => (
              <div key={idx} className={`message ${msg.role}`}>
                <div className="message-avatar">
                  {msg.role === 'user' ? '👤' : '🤖'}
                </div>
                <div className="message-content">{msg.content}</div>
              </div>
            ))}

            {loading && (
              <div className="message assistant">
                <div className="message-avatar">🤖</div>
                <div className="message-content">
                  <div className="typing-animation">
                    <span></span><span></span><span></span>
                  </div>
                  {thinkingSeconds >= 3 && (
                    <div style={{ fontSize: '0.75rem', color: '#888', marginTop: '4px' }}>
                      Thinking... {thinkingSeconds}s
                    </div>
                  )}
                </div>
              </div>
            )}

            {error && (
              <div className="message-error">
                ⚠️ {error}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Form */}
          <form onSubmit={sendMessage} className="chatbot-input-form">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your question..."
              disabled={loading}
              aria-label="Chat input"
            />
            <button type="submit" disabled={loading} aria-label="Send message">
              {loading ? '⏳' : '➤'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

export default Chatbot;
