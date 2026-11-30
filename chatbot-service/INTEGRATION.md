# Chatbot Setup & Integration Guide

## ✅ Successfully Integrated!

The chatbot has been completely integrated into the ShopEase e-commerce website as a floating widget at the bottom right corner of every page.

---

## What Was Added

### 1. **Chatbot Component** (`client/src/components/Chatbot.jsx`)
- React component for the chatbot UI
- Handles user messages and responses
- Maintains conversation history
- Auto-scrolls to latest messages
- Loading states and error handling
- Session-based user tracking

### 2. **Chatbot Styling** (`client/src/components/Chatbot.css`)
- Floating button at bottom-right (64x64px)
- Smooth animations and transitions
- Responsive design (works on mobile/tablet/desktop)
- Dark mode support
- Professional gradient theme matching ShopEase brand
- Fully accessible with ARIA labels

### 3. **Updated App.js**
- Imported Chatbot component
- Placed in BrowserRouter but outside Routes
- Ensures chatbot appears on every page

---

## Features

✨ **User Experience:**
- 💬 Floating chat button at bottom right
- 🎯 One-click to open/close chat
- 👋 Welcome message on first open
- 📱 Fully responsive (mobile-friendly)
- 🌙 Dark mode support
- ⌨️ Keyboard accessible

🤖 **Chatbot Features:**
- Real-time conversation with AI
- Message history per session
- User context awareness (cart, preferences)
- Product search integration
- Error recovery
- Auto-reconnect on failure

🎨 **Design:**
- Matches ShopEase brand colors (#667eea to #764ba2)
- Smooth animations
- Professional UI with emojis
- Typing indicators
- Message timestamps

---

## Running the Complete Stack

### Prerequisites Checklist
- ✅ Node.js v24+ installed
- ✅ npm v11+ installed
- ✅ Python 3.8+ (for chatbot service)

### Step 1: Start Chatbot Service

Choose one LLM provider:

**Option A: Ollama (Recommended)**
```bash
# Terminal 1: Start Ollama
ollama pull mistral
ollama serve

# Terminal 2: Start chatbot service
cd chatbot-service
pip install Flask Flask-CORS python-dotenv requests
python server.py
```

**Option B: HuggingFace Transformers**
```bash
cd chatbot-service
pip install -r requirements.txt
python server.py
```

### Step 2: Start E-Commerce Backend

```bash
# Terminal 3: From ShopEasy directory
npm start
```

This will:
- ✅ Start backend on http://localhost:5000
- ✅ Start frontend on http://localhost:3000
- ✅ Auto-open browser to website

### Step 3: Use the Chatbot

1. **Visit** http://localhost:3000
2. **Click** the 💬 button at bottom right
3. **Ask** questions like:
   - "What products do you have?"
   - "Show me speakers"
   - "What's the price of headphones?"
   - "Help me with my cart"

---

## API Integration

The chatbot communicates with the backend via these endpoints:

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/chat` | POST | Send message to chatbot |
| `/products/search` | POST | Search products |
| `/cart/info` | GET | Get shopping cart info |
| `/context` | POST | Set user preferences |

See `chatbot-service/README.md` for full API documentation.

---

## Frontend Architecture

```jsx
App.js
├── Navigation (sticky header)
├── Routes
│   ├── HomePage (product grid)
│   ├── ProductPage (product details)
│   └── CartPage (shopping cart)
└── Chatbot ← NEW! (floating widget)
    ├── Toggle Button (bottom-right)
    └── Chat Window
        ├── Header (title + actions)
        ├── Messages Area (conversation)
        └── Input Form (user input)
```

---

## Customization Options

### Change Chat Position

Edit `client/src/components/Chatbot.css`:
```css
.chatbot-container {
  bottom: 24px;    /* Change vertical position */
  right: 24px;     /* Change horizontal (right: auto; left: 24px for left side) */
}
```

### Change Colors

In `Chatbot.css`, update gradient colors:
```css
background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
/* Replace with your colors */
```

### Change Welcome Message

In `Chatbot.jsx`, modify the welcome section:
```jsx
<div className="welcome-text">
  <p>Your custom title</p>
  <p>Your custom message</p>
</div>
```

### Change Button Size

In `Chatbot.css`:
```css
.chatbot-toggle {
  width: 64px;   /* Adjust size */
  height: 64px;
}
```

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Chatbot connection error | Ensure chatbot service running on port 5001 |
| "Backend unavailable" | Make sure Node.js backend running on port 5000 |
| Chatbot button not visible | Check z-index in CSS (should be 9999) |
| Messages not loading | Check browser console for network errors |
| LLM timeout | Ensure Ollama/transformers service is running |
| Responsive issues | Clear browser cache and refresh |

---

## File Structure

```
ShopEase/
├── client/src/
│   ├── components/
│   │   ├── Chatbot.jsx         ← NEW: Chatbot component
│   │   ├── Chatbot.css         ← NEW: Chatbot styles
│   │   ├── Navigation.js        (existing)
│   │   └── ...
│   ├── pages/
│   │   ├── HomePage.js
│   │   ├── ProductPage.js
│   │   └── CartPage.js
│   ├── App.js                  ← UPDATED: Added Chatbot import/usage
│   └── ...
├── chatbot-service/
│   ├── server.py              (Flask HTTP server)
│   ├── chatbot.py             (AI assistant logic)
│   ├── config.py              (configuration)
│   ├── requirements.txt
│   └── README.md
└── server/
    └── ... (Node.js backend)
```

---

## Development Notes

- Chatbot state is isolated per session (sessionStorage)
- User ID is auto-generated per session (timestamp-based)
- Conversation history is maintained in React state
- Messages auto-scroll to latest
- Responsive breakpoints: 1200px, 768px, 480px
- ARIA labels and semantic HTML for accessibility

---

## Next Steps

✅ **Completed:**
- Chatbot component created
- Styling implemented
- Integration with App.js done
- API endpoints ready

🚀 **Ready to:**
1. Start all services (`npm start` + chatbot + Ollama)
2. Test chatbot on website
3. Customize colors/text as needed
4. Deploy to production

---

## Production Deployment

Before deploying, update these for production:

1. **Backend API URL** (in `chatbot-service/.env`):
   ```
   BACKEND_API_URL=https://your-domain.com/api
   ```

2. **Chatbot API URL** (in Chatbot.jsx):
   ```javascript
   const CHATBOT_API = 'https://your-chatbot-domain.com';
   ```

3. **CORS Settings** (ensure chatbot-service allows your domain)

4. **Environment Variables** (use strong credentials for Strands SDK)

---

**🎉 Chatbot is ready to use! Start the services and test it out.**
