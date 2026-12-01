import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { useCart } from '../context/CartContext';
import './Chatbot.css';

const INITIAL_MESSAGES = [
  {
    id: 1,
    role: 'bot',
    text: "👋 Hi! I'm your AI Bookstore Assistant. I can recommend books by genre, author or price, search our catalogue, or add books directly to your cart!",
    suggestions: ['Recommend a book', 'Sci-Fi books', 'Books under $15', 'Shipping policy'],
  },
];

export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const { addToCart } = useCart();

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const handleAddToCart = async (book) => {
    const res = await addToCart(book.id, 1);
    if (res.success) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now(),
          role: 'bot',
          text: `✅ Added "${book.title}" to your cart ($${book.price.toFixed(2)})!`,
        },
      ]);
    } else {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now(),
          role: 'bot',
          text: `⚠️ Could not add "${book.title}": ${res.message}`,
        },
      ]);
    }
  };

  const processQuery = async (queryText) => {
    const text = queryText.toLowerCase().trim();

    // 1. Check for Add to cart command
    const addMatch = text.match(/(?:add|buy|cart)\s+(?:a\s+copy\s+of\s+)?["']?([^"']+)["']?/i);
    if (addMatch && !text.includes('how to') && !text.includes('policy')) {
      const bookQuery = addMatch[1].replace(/to\s+(?:the\s+)?cart/i, '').trim();
      if (bookQuery) {
        try {
          const res = await axios.get('/api/books', { params: { search: bookQuery, limit: 1 } });
          if (res.data.data.length > 0) {
            const book = res.data.data[0];
            const cartRes = await addToCart(book.id, 1);
            if (cartRes.success) {
              return {
                text: `✅ Added "${book.title}" by ${book.author} to your cart for $${book.price.toFixed(2)}!`,
                books: [book],
              };
            }
            return { text: `⚠️ Couldn't add "${book.title}": ${cartRes.message}` };
          }
        } catch (err) {
          console.error(err);
        }
      }
    }

    // 2. Recommendations / Search by genre
    if (text.includes('sci-fi') || text.includes('science fiction')) {
      try {
        const res = await axios.get('/api/books', { params: { genre: 'Science Fiction', limit: 3 } });
        return {
          text: "Here are top Science Fiction titles in our collection:",
          books: res.data.data,
        };
      } catch (err) {
        console.error(err);
      }
    }

    if (text.includes('classic') || text.includes('literature')) {
      try {
        const res = await axios.get('/api/books', { params: { genre: 'Classics', limit: 3 } });
        return {
          text: "Here are timeless Classics you might enjoy:",
          books: res.data.data,
        };
      } catch (err) {
        console.error(err);
      }
    }

    if (text.includes('tech') || text.includes('coding') || text.includes('programming')) {
      try {
        const res = await axios.get('/api/books', { params: { genre: 'Technology', limit: 3 } });
        return {
          text: "Here are top Software & Technology books:",
          books: res.data.data,
        };
      } catch (err) {
        console.error(err);
      }
    }

    // 3. Price filter
    const underMatch = text.match(/(?:under|less than|budget|below)\s+\$?(\d+)/i);
    if (underMatch) {
      const maxPrice = Number(underMatch[1]);
      try {
        const res = await axios.get('/api/books', { params: { maxPrice, sort: 'price', order: 'asc', limit: 3 } });
        return {
          text: `Here are great books under $${maxPrice}:`,
          books: res.data.data,
        };
      } catch (err) {
        console.error(err);
      }
    }

    // 4. Shipping & policy FAQs
    if (text.includes('shipping') || text.includes('delivery')) {
      return {
        text: "🚚 Standard Shipping is FREE on all orders! Digital invoices and instant order confirmations are issued immediately upon checkout.",
        suggestions: ['Recommend a book', 'Books under $15'],
      };
    }

    if (text.includes('return') || text.includes('refund')) {
      return {
        text: "📦 We offer a 30-day hassle-free return policy for physical books in original condition.",
      };
    }

    if (text.includes('genre') || text.includes('categories')) {
      try {
        const res = await axios.get('/api/books/genres');
        const genresList = res.data.data.map((g) => `${g.genre} (${g.count})`).join(', ');
        return {
          text: `📚 We currently carry books in: ${genresList}. Which one would you like to explore?`,
          suggestions: ['Sci-Fi books', 'Classics', 'Tech books'],
        };
      } catch (err) {
        console.error(err);
      }
    }

    // 5. General search by keyword
    try {
      const cleanSearch = text.replace(/(?:recommend|find|search|show me|tell me about|book|books)/gi, '').trim();
      const res = await axios.get('/api/books', { params: { search: cleanSearch || undefined, limit: 3 } });
      if (res.data.data.length > 0) {
        return {
          text: `Here are matching books from our bookstore:`,
          books: res.data.data,
        };
      }
    } catch (err) {
      console.error(err);
    }

    return {
      text: "I can help you discover books by title, author, or genre (e.g. 'Sci-Fi books', 'Clean Code', 'Books under $15'), or add books to your cart!",
      suggestions: ['Recommend a book', 'Sci-Fi books', 'Books under $15', 'Shipping policy'],
    };
  };

  const handleSend = async (queryToRun) => {
    const q = (typeof queryToRun === 'string' ? queryToRun : input).trim();
    if (!q || loading) return;

    setInput('');
    const userMsg = { id: Date.now(), role: 'user', text: q };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const reply = await processQuery(q);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'bot',
          text: reply.text,
          books: reply.books,
          suggestions: reply.suggestions,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'bot',
          text: "Sorry, I had trouble finding that. Try searching by title, author, or genre!",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        className="chatbot-toggle-btn"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Toggle Bookstore Assistant"
      >
        <span>🤖</span>
        <span>{isOpen ? 'Close Chat' : 'Book Assistant'}</span>
      </button>

      {isOpen && (
        <div className="chatbot-window">
          <div className="chatbot-header">
            <div className="chatbot-header-title">
              <span style={{ fontSize: '1.4rem' }}>🤖</span>
              <div>
                <h3>Bookstore Assistant</h3>
                <span className="chatbot-status">● Live AI Helper</span>
              </div>
            </div>
            <button className="chatbot-close-btn" onClick={() => setIsOpen(false)}>
              ✕
            </button>
          </div>

          <div className="chatbot-messages">
            {messages.map((m) => (
              <div key={m.id} className={`chat-bubble ${m.role}`}>
                <div>{m.text}</div>

                {m.books && m.books.length > 0 && (
                  <div style={{ marginTop: '8px' }}>
                    {m.books.map((b) => (
                      <div key={b.id} className="chat-book-item">
                        <img
                          src={b.cover_image || `https://covers.openlibrary.org/b/isbn/${b.isbn}-M.jpg`}
                          alt={b.title}
                          className="chat-book-cover"
                          onError={(e) => {
                            e.target.style.display = 'none';
                          }}
                        />
                        <div className="chat-book-info">
                          <div className="chat-book-title">{b.title}</div>
                          <div className="chat-book-author">by {b.author}</div>
                          <div className="chat-book-price">${Number(b.price).toFixed(2)}</div>
                        </div>
                        <button className="chat-add-btn" onClick={() => handleAddToCart(b)}>
                          + Add
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {m.suggestions && (
                  <div className="chat-suggestions">
                    {m.suggestions.map((s, idx) => (
                      <button
                        key={idx}
                        className="suggestion-chip"
                        onClick={() => handleSend(s)}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="chat-bubble bot" style={{ fontStyle: 'italic', color: '#64748b' }}>
                Thinking... 💭
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form
            className="chatbot-input-form"
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
          >
            <input
              type="text"
              className="chatbot-input"
              placeholder="Ask for recommendations, e.g. 'Sci-Fi'..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button type="submit" className="chatbot-send-btn" disabled={!input.trim() || loading}>
              ➤
            </button>
          </form>
        </div>
      )}
    </>
  );
}
