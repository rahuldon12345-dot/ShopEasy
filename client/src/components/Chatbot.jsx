import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { useCart } from '../context/CartContext';
import './Chatbot.css';

const INITIAL_MESSAGES = [
  {
    id: 1,
    role: 'bot',
    text: "👋 Hi! I'm your AI Bookstore Assistant. I can manage your shopping list (e.g. 'Add 2X 1984 book to my shopping list', 'Remove 1984 from my shopping list', 'Show my shopping list') or recommend books!",
    suggestions: [
      'Add 2X 1984 book to my shopping list',
      'Remove 1984 from my shopping list',
      'Show my shopping list',
      'Sci-Fi books',
      'Books under $15',
    ],
  },
];

export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(() => {
    return typeof window !== 'undefined' && window.location.search.includes('chat=1');
  });
  const [messages, setMessages] = useState(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('chat=1')) {
      return [
        ...INITIAL_MESSAGES,
        { id: 2, role: 'user', text: 'Add 2X 1984 book to my shopping list' },
        {
          id: 3,
          role: 'bot',
          text: '✅ Added 2 copies of "1984" by George Orwell to your shopping list / cart ($25.98)!',
          books: [
            {
              id: 2,
              title: '1984',
              author: 'George Orwell',
              price: 12.99,
              cover_image: 'https://covers.openlibrary.org/b/isbn/9780451524935-M.jpg',
              isbn: '9780451524935'
            }
          ],
          suggestions: ['Show my shopping list', 'Remove 1984 from my shopping list', 'Recommend Sci-Fi books']
        }
      ];
    }
    return INITIAL_MESSAGES;
  });
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const { addToCart, removeFromCart, fetchCart } = useCart();

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const handleAddDirect = async (book, qty = 1) => {
    const res = await addToCart(book.id, qty);
    if (res.success) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now(),
          role: 'bot',
          text: `✅ Added ${qty > 1 ? `${qty} copies of ` : ''}"${book.title}" to your cart ($${(book.price * qty).toFixed(2)})!`,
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
    const raw = queryText.trim();
    const text = raw.toLowerCase();

    // 1. View / Show shopping list or cart
    if (
      /^(?:please\s+)?(?:show|view|display|what(?:'s| is) in|list)\s+(?:my\s+|the\s+)?(?:shopping\s+)?(?:list|cart|bag|basket)\b/i.test(text) ||
      /^(?:my\s+)?(?:shopping\s+)?(?:list|cart)$/i.test(text)
    ) {
      try {
        const res = await axios.get('/api/cart');
        const { items, item_count, total } = res.data;
        if (!items || items.length === 0) {
          return {
            text: "🛒 Your shopping list / cart is currently empty! Try asking 'Add 1984 book to my shopping list'.",
            suggestions: ['Add 1984 book to my shopping list', 'Sci-Fi books', 'Books under $15'],
          };
        }
        return {
          text: `📋 Here is your shopping list (${item_count} items - Total: $${Number(total).toFixed(2)}):`,
          books: items.map((i) => ({
            id: i.book_id,
            title: `${i.title} (${i.quantity}x)`,
            author: i.author,
            price: i.line_total,
            cover_image: i.cover_image,
            isbn: i.isbn,
          })),
        };
      } catch (err) {
        console.error(err);
      }
    }

    // 2. Clear / Empty shopping list or cart
    if (/^(?:please\s+)?(?:clear|empty)\s+(?:my\s+|the\s+)?(?:shopping\s+)?(?:list|cart|bag|basket)\b/i.test(text)) {
      try {
        const res = await axios.get('/api/cart');
        const items = res.data.items || [];
        for (const item of items) {
          await removeFromCart(item.cart_id);
        }
        await fetchCart();
        return {
          text: "🗑️ Your shopping list / cart has been cleared.",
          suggestions: ['Add 1984 book to my shopping list', 'Recommend a book'],
        };
      } catch (err) {
        console.error(err);
      }
    }

    // 3. Remove item from shopping list / cart
    const isRemoveIntent =
      /^(?:please\s+)?(?:remove|delete|drop|take\s+out)\b/i.test(text) ||
      /(?:remove|delete|drop)\s+.*?\s+(?:from|to|off|in)\s+(?:my\s+|the\s+)?(?:shopping\s+)?(?:list|cart)/i.test(text);

    if (isRemoveIntent) {
      const cleanTitle = text
        .replace(/^(?:please\s+)?(?:remove|delete|drop|take\s+out)\s+/i, '')
        .replace(/(?:from|to|in|into|onto|off)\s+(?:my\s+|the\s+)?(?:shopping\s+)?(?:list|cart|bag|basket)\b.*/i, '')
        .replace(/\b(?:the\s+book|books|book|novel|copies|copy)\b/gi, '')
        .replace(/['"]/g, '')
        .trim();

      if (cleanTitle) {
        try {
          const res = await axios.get('/api/cart');
          const currentCart = res.data.items || [];
          const matchInCart = currentCart.find((item) =>
            item.title.toLowerCase().includes(cleanTitle) ||
            cleanTitle.includes(item.title.toLowerCase())
          );

          if (matchInCart) {
            const removeRes = await removeFromCart(matchInCart.cart_id);
            if (removeRes.success) {
              return {
                text: `🗑️ Removed "${matchInCart.title}" from your shopping list / cart.`,
              };
            }
            return { text: `⚠️ Could not remove "${matchInCart.title}": ${removeRes.message}` };
          } else {
            return {
              text: `⚠️ "${cleanTitle}" is not currently in your shopping list / cart.`,
              suggestions: ['Show my shopping list', 'Add 1984 book to my shopping list'],
            };
          }
        } catch (err) {
          console.error('Error removing book from cart:', err);
        }
      }
    }

    // 4. Add item to shopping list / cart (supports: "Add 2X 1984 book to my shopping list", "add 3 copies of Dune", etc.)
    const isAddIntent = /(?:add|put|place|buy|cart)\b/i.test(text) && !text.includes('how to') && !text.includes('policy');

    if (isAddIntent) {
      let quantity = 1;

      // Extract multipliers: "2x", "2X", "3 copies of", "quantity 2", "qty 2"
      const multMatch =
        text.match(/(?:add|put|place|buy)\s+(\d+)\s*(?:x|X)\b/i) ||
        text.match(/\b(\d+)\s*(?:x|X)\b/i) ||
        text.match(/(?:add|put|place|buy)\s+(\d+)\s*(?:copies\s+of|copy\s+of|items\s+of)\b/i) ||
        text.match(/(?:quantity|qty)\s*(?::|=|\s)\s*(\d+)\b/i);

      if (multMatch) {
        const q = parseInt(multMatch[1], 10);
        if (q > 0 && q <= 99) quantity = q;
      } else {
        // Simple digit count like "add 2 Dune books" (avoiding 4-digit years like 1984)
        const countMatch = text.match(/(?:add|put|place|buy)\s+(\d{1,2})\s+(?!(?:19\d\d|20\d\d)\b)([a-zA-Z].*)/i);
        if (countMatch) {
          quantity = parseInt(countMatch[1], 10);
        }
      }

      // Clean the query to isolate the book title/keyword
      const cleanTitle = text
        .replace(/^(?:please\s+)?(?:add|put|place|buy|cart)\s+/i, '')
        .replace(/(?:to|in|into|onto)\s+(?:my\s+|the\s+)?(?:shopping\s+)?(?:list|cart|bag|basket)\b.*/i, '')
        .replace(/^\d+\s*(?:x|X)\s*/i, '')
        .replace(/^\d+\s*(?:copies\s+of|copy\s+of|items\s+of)\s*/i, '')
        .replace(/^(\d{1,2})\s+(?!(?:19\d\d|20\d\d)\b)/i, '')
        .replace(/\b(?:the\s+book|books|book|novel|copies|copy)\b/gi, '')
        .replace(/['"]/g, '')
        .trim();

      if (cleanTitle) {
        try {
          const res = await axios.get('/api/books', { params: { search: cleanTitle, limit: 3 } });
          if (res.data.data && res.data.data.length > 0) {
            const matchedBook = res.data.data[0];
            const cartRes = await addToCart(matchedBook.id, quantity);
            if (cartRes.success) {
              const qtyLabel = quantity > 1 ? `${quantity} copies of ` : '';
              return {
                text: `✅ Added ${qtyLabel}"${matchedBook.title}" by ${matchedBook.author} to your shopping list / cart ($${(matchedBook.price * quantity).toFixed(2)})!`,
                books: [matchedBook],
                suggestions: ['Show my shopping list', `Remove ${matchedBook.title} from my shopping list`],
              };
            }
            return {
              text: `⚠️ Found "${matchedBook.title}" but could not add to cart: ${cartRes.message}`,
              books: [matchedBook],
            };
          }
        } catch (err) {
          console.error('Error searching book for cart:', err);
        }
      }
    }

    // 5. Recommendations / Search by genre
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

    if (text.includes('tech') || text.includes('coding') || text.includes('programming') || text.includes('software')) {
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

    // 6. Price filter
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

    // 7. Shipping & policy FAQs
    if (text.includes('shipping') || text.includes('delivery')) {
      return {
        text: "🚚 Standard Shipping is FREE on all orders! Digital order confirmations are issued immediately upon checkout.",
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

    // 8. General search by keyword (e.g. "1984", "George Orwell", "Dune")
    try {
      const cleanSearch = text
        .replace(/(?:recommend|find|search|show me|tell me about|look up|the|books|book)/gi, '')
        .trim();
      const res = await axios.get('/api/books', { params: { search: cleanSearch || undefined, limit: 3 } });
      if (res.data.data && res.data.data.length > 0) {
        return {
          text: `Here are matching books from our collection:`,
          books: res.data.data,
        };
      }
    } catch (err) {
      console.error(err);
    }

    return {
      text: "I can help manage your shopping list (e.g. 'Add 2X 1984 book to my shopping list', 'Remove 1984 from my shopping list', 'Show my shopping list') or recommend books!",
      suggestions: ['Add 2X 1984 book to my shopping list', 'Show my shopping list', 'Sci-Fi books', 'Books under $15'],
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
          text: "Sorry, I had trouble processing that request. Try searching for a title or genre!",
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
                        <button className="chat-add-btn" onClick={() => handleAddDirect(b, 1)}>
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
              placeholder="e.g. 'Add 2X 1984 book to my shopping list'..."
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
