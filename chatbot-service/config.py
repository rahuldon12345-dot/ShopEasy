import os
import logging
import sys
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

class Config:
    """Configuration class for the Chatbot Service."""

    # Service Config
    CHATBOT_HOST = os.getenv("CHATBOT_HOST", "0.0.0.0")
    CHATBOT_PORT = os.getenv("CHATBOT_PORT", 5001)
    CHATBOT_DEBUG = os.getenv("CHATBOT_DEBUG", "False").lower() in ("true", "1")

    # LLM Config
    LLM_PROVIDER = os.getenv("LLM_PROVIDER", "ollama")
    LLM_MODEL = os.getenv("LLM_MODEL", "llama3") # A reasonable default
    OLLAMA_API_URL = os.getenv("OLLAMA_API_URL", "http://localhost:11434/api/chat")

    # Backend API
    BACKEND_API_URL = os.getenv("BACKEND_API_URL", "http://localhost:5000/api")

    # Logging
    LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO").upper()
    LOG_FILE = os.getenv("LOG_FILE", "chatbot.log")

    # Knowledge Base - Path to the markdown file in the parent directory
    KNOWLEDGE_BASE_FILE = os.path.join(os.path.dirname(__file__), '..', 'QUICK_START.md')

# --- Validation Step ---
# Ensure critical configurations are valid before the app tries to use them.
try:
    # Validate that the port is an integer
    Config.CHATBOT_PORT = int(Config.CHATBOT_PORT)
except (ValueError, TypeError):
    print(f"\n--- CONFIGURATION ERROR ---", file=sys.stderr)
    print(f"Invalid value for CHATBOT_PORT in your .env file. It must be a number.", file=sys.stderr)
    sys.exit(1)