# Chatbot Service Quick Start Guide

## 5-Minute Setup

### Option 1: Ollama (Easiest - Recommended)

1. **Download Ollama**: https://ollama.ai
2. **In Terminal 1** - Start Ollama:
   ```bash
   ollama pull mistral
   ollama serve
   ```

3. **In Terminal 2** - Start chatbot service:
   ```bash
   cd chatbot-service
   pip install Flask Flask-CORS python-dotenv requests
   python server.py
   ```

4. **In Terminal 3** - Start backend (from main directory):
   ```bash
   npm start
   ```

5. **Open** http://localhost:3000 and chat! 💬

---

### Option 2: HuggingFace Transformers

1. **Install dependencies** (includes PyTorch ~2GB):
   ```bash
   cd chatbot-service
   pip install -r requirements.txt
   ```

2. **Update .env**:
   ```
   LLM_PROVIDER=huggingface
   LLM_MODEL=mistralai/Mistral-7B-Instruct-v0.1
   ```

3. **Start service**:
   ```bash
   python server.py
   ```

4. **Start backend** (separate terminal):
   ```bash
   npm start
   ```

5. **Open** http://localhost:3000 ✨

---

### Option 3: Strands Agents SDK (Advanced)

1. **Get credentials** from AWS Bedrock:
   - Set `STRANDS_ACCESS_KEY`
   - Set `STRANDS_SECRET_KEY`

2. **Install dependencies**:
   ```bash
   pip install -r requirements-strands.txt
   ```

3. **Update .env** - add Strands credentials

4. **Start**:
   ```bash
   python server.py
   ```

---

## API Quick Reference

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/health` | Server status |
| POST | `/chat` | Send message to chatbot |
| POST | `/context` | Set user context |
| POST | `/products/search` | Recommend products |
| GET | `/cart/info` | Get cart from backend |
| GET | `/history` | View conversation |
| DELETE | `/history` | Clear conversation |

---

## Example: Send a Message

```bash
curl -X POST http://localhost:5001/chat \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Show me bluetooth speakers",
    "user_id": "user123",
    "session_id": "session456"
  }'
```

---

## Frontend Integration (3 steps)

1. **Create** `client/src/components/Chatbot.jsx` (use code from README.md)
2. **Create** `client/src/components/Chatbot.css` (use code from README.md)
3. **Import** in `client/src/App.js`:
   ```jsx
   import Chatbot from './components/Chatbot';
   
   // In App component:
   <Chatbot />
   ```

---

## File Structure

```
chatbot-service/
├── config.py              # Configuration management
├── chatbot.py             # AI assistant logic
├── server.py              # Flask HTTP server
├── requirements.txt       # Python dependencies
├── requirements-strands.txt # Strands SDK dependencies
├── .env.example           # Environment variables template
├── README.md              # Full documentation
├── START-SERVICES.ps1     # Windows startup script
└── QUICK_START.md        # This file
```

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Ollama not found | Download from https://ollama.ai and add to PATH |
| Port 5001 in use | Change `CHATBOT_PORT` in .env to different port |
| "Backend unavailable" | Make sure backend is running on port 5000 first |
| LLM timeout | Increase timeout or use faster model (tiny-llama) |
| Import errors | Run `pip install -r requirements.txt` first |

---

## Next Steps

- ✅ Integrate React chatbot component
- ✅ Test with different LLM providers
- ✅ Add custom conversation patterns
- ✅ Fine-tune responses for your products
- ✅ Deploy to production

---

**Need help?** Check [README.md](README.md) for full documentation and API examples.
