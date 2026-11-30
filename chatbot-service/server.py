"""
HTTP Server for Shopping Assistant Chatbot
Provides REST API endpoints for frontend integration and backend interaction
"""

import logging
import sys
import json
from datetime import datetime
from typing import Dict, Any, Optional

# --- Pre-flight Checks ---
# 1. Check if running in a virtual environment to prevent dependency issues.
is_venv = hasattr(sys, 'real_prefix') or (hasattr(sys, 'base_prefix') and sys.base_prefix != sys.prefix)
if not is_venv:
    print("\n--- ERROR: NOT IN A VIRTUAL ENVIRONMENT ---\n", file=sys.stderr)
    print("This script must be run inside its virtual environment to ensure all dependencies are available.", file=sys.stderr)
    print("Please use the 'START-SERVICES.ps1' script, which handles this automatically.", file=sys.stderr)
    print("If running manually, first activate the venv: .\\.venv\\Scripts\\activate\n", file=sys.stderr)
    sys.exit(1)

# 2. Check for required packages and provide a helpful error if they are missing.
try:
    from flask import Flask, request, jsonify
    from flask_cors import CORS
    import requests
except ImportError as e:
    print(f"\n--- ERROR: MISSING PACKAGE: {e} ---\n", file=sys.stderr)
    print("A required Python package is not installed in your virtual environment.", file=sys.stderr)
    print("Please run the 'START-SERVICES.ps1' script again. It will automatically install all dependencies.", file=sys.stderr)
    sys.exit(1)

from chatbot import ShoppingAssistant
from config import Config


# Configure logging
logging.basicConfig(
    level=Config.LOG_LEVEL,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    handlers=[
        logging.FileHandler(Config.LOG_FILE),
        logging.StreamHandler(),
    ],
)
logger = logging.getLogger(__name__)

# Initialize Flask app
app = Flask(__name__)
CORS(app)

# --- Eager Initialization of Chatbot ---
# Initialize the chatbot when the application starts.
# This is better than lazy loading on the first request because it ensures
# the service is fully ready and fails fast if there's a configuration issue.
try:
    logger.info("Initializing ShoppingAssistant...")
    chatbot = ShoppingAssistant()
    logger.info("ShoppingAssistant initialized successfully.")
except Exception as e:
    logger.critical(f"FATAL: Failed to initialize ShoppingAssistant: {e}", exc_info=True)
    sys.exit(1) # Exit if the core component cannot be initialized.

@app.route("/health", methods=["GET"])
def health_check():
    """Health check endpoint"""
    return jsonify(
        {
            "status": "healthy",
            "service": "ShopEase Chatbot Service",
            "timestamp": datetime.now().isoformat(),
            "version": "1.0.0",
        }
    )


@app.route("/chat", methods=["POST"])
def chat():
    """
    Chat endpoint - Process user message and return assistant response

    Request JSON:
    {
        "message": "What products do you recommend?",
        "user_id": "user123"  (optional),
        "session_id": "session456"  (optional)
    }

    Response:
    {
        "status": "success",
        "response": "I'd be happy to help...",
        "user_context": {...},
        "conversation_length": 2
    }
    """
    try:
        data = request.get_json()

        if not data or "message" not in data:
            return (
                jsonify(
                    {
                        "status": "error",
                        "message": "Missing 'message' field in request",
                    }
                ),
                400,
            )

        message = data.get("message", "").strip()
        user_id = data.get("user_id", "anonymous")
        session_id = data.get("session_id", "default")

        if not message:
            return (
                jsonify(
                    {
                        "status": "error",
                        "message": "Message cannot be empty",
                    }
                ),
                400,
            )

        logger.info(
            f"Chat request from user: {user_id}, session: {session_id}"
        )

        # Process message through chatbot
        response = chatbot.chat(message, session_id=str(session_id))

        return jsonify(response), 200

    except Exception as e:
        logger.error(f"Error in chat endpoint: {str(e)}")
        return (
            jsonify(
                {
                    "status": "error",
                    "message": "Internal server error",
                    "error": str(e),
                }
            ),
            500,
        )


@app.route("/context", methods=["POST"])
def set_context():
    """
    Set user context for personalized responses

    Request JSON:
    {
        "user_id": "user123",
        "cart_items": [...],
        "preferences": {...}
    }

    Response:
    {
        "status": "success",
        "message": "Context updated"
    }
    """
    try:
        data = request.get_json()
        user_id = data.get("user_id", "anonymous")
        cart_items = data.get("cart_items", [])
        preferences = data.get("preferences", {})

        chatbot.add_context(user_id, cart_items, preferences)

        logger.info(f"Context updated for user: {user_id}")

        return (
            jsonify(
                {
                    "status": "success",
                    "message": "Context updated successfully",
                }
            ),
            200,
        )

    except Exception as e:
        logger.error(f"Error in context endpoint: {str(e)}")
        return (
            jsonify(
                {
                    "status": "error",
                    "message": "Failed to update context",
                    "error": str(e),
                }
            ),
            500,
        )


@app.route("/products/search", methods=["POST"])
def search_products():
    """
    Search products via backend API based on chatbot context

    Request JSON:
    {
        "query": "bluetooth speakers",
        "category": "electronics"  (optional)
    }

    Response:
    {
        "status": "success",
        "products": [...]
    }
    """
    try:
        data = request.get_json()
        query = data.get("query", "").strip()

        if not query:
            return (
                jsonify(
                    {
                        "status": "error",
                        "message": "Query cannot be empty",
                    }
                ),
                400,
            )

        # Query backend API for products
        backend_url = f"{Config.BACKEND_API_URL}/products"
        params = {"search": query}

        if "category" in data:
            params["category"] = data["category"]

        response = requests.get(backend_url, params=params, timeout=5)

        if response.status_code == 200:
            products = response.json()
            logger.info(
                f"Found {len(products.get('products', []))} products for query: {query}"
            )
            return jsonify({"status": "success", "products": products}), 200
        else:
            logger.warning(
                f"Backend returned status {response.status_code}"
            )
            return (
                jsonify(
                    {
                        "status": "error",
                        "message": "Failed to search products",
                    }
                ),
                500,
            )

    except requests.exceptions.ConnectionError:
        logger.error("Could not connect to backend API")
        return (
            jsonify(
                {
                    "status": "error",
                    "message": "Backend service unavailable",
                }
            ),
            503,
        )
    except Exception as e:
        logger.error(f"Error in search_products endpoint: {str(e)}")
        return (
            jsonify(
                {
                    "status": "error",
                    "message": "Internal server error",
                    "error": str(e),
                }
            ),
            500,
        )


@app.route("/cart/info", methods=["GET"])
def get_cart_info():
    """
    Get cart information from backend

    Query Parameters:
    - session_id: Session identifier

    Response:
    {
        "status": "success",
        "cart": {...}
    }
    """
    try:
        session_id = request.args.get("session_id", "default")

        backend_url = f"{Config.BACKEND_API_URL}/cart"
        response = requests.get(backend_url, timeout=5)

        if response.status_code == 200:
            cart = response.json()
            logger.info(f"Retrieved cart for session: {session_id}")
            return jsonify({"status": "success", "cart": cart}), 200
        else:
            logger.warning(
                f"Backend returned status {response.status_code}"
            )
            return (
                jsonify(
                    {
                        "status": "error",
                        "message": "Failed to retrieve cart",
                    }
                ),
                500,
            )

    except requests.exceptions.ConnectionError:
        logger.error("Could not connect to backend API")
        return (
            jsonify(
                {
                    "status": "error",
                    "message": "Backend service unavailable",
                }
            ),
            503,
        )
    except Exception as e:
        logger.error(f"Error in get_cart_info endpoint: {str(e)}")
        return (
            jsonify(
                {
                    "status": "error",
                    "message": "Internal server error",
                    "error": str(e),
                }
            ),
            500,
        )


@app.route("/history", methods=["GET"])
def get_conversation_history():
    """
    Get conversation history

    Response:
    {
        "status": "success",
        "history": [...]
    }
    """
    try:
        history = chatbot.get_conversation_history()
        logger.info(f"Retrieved conversation history: {len(history)} messages")
        return (
            jsonify(
                {"status": "success", "history": history}
            ),
            200,
        )

    except Exception as e:
        logger.error(f"Error in get_conversation_history endpoint: {str(e)}")
        return (
            jsonify(
                {
                    "status": "error",
                    "message": "Failed to retrieve history",
                    "error": str(e),
                }
            ),
            500,
        )


@app.route("/history", methods=["DELETE"])
def clear_conversation_history():
    """
    Clear conversation history

    Response:
    {
        "status": "success",
        "message": "Conversation cleared"
    }
    """
    try:
        chatbot.clear_conversation()
        logger.info("Conversation history cleared")
        return (
            jsonify(
                {
                    "status": "success",
                    "message": "Conversation cleared successfully",
                }
            ),
            200,
        )

    except Exception as e:
        logger.error(f"Error in clear_conversation_history endpoint: {str(e)}")
        return (
            jsonify(
                {
                    "status": "error",
                    "message": "Failed to clear history",
                    "error": str(e),
                }
            ),
            500,
        )


@app.route("/config", methods=["GET"])
def get_config():
    """
    Get service configuration (non-sensitive information)

    Response:
    {
        "status": "success",
        "config": {...}
    }
    """
    try:
        config_info = {
            "llm_provider": Config.LLM_PROVIDER,
            "llm_model": Config.LLM_MODEL,
            "chatbot_port": Config.CHATBOT_PORT,
            "backend_api_url": Config.BACKEND_API_URL,
        }
        return jsonify({"status": "success", "config": config_info}), 200

    except Exception as e:
        logger.error(f"Error in get_config endpoint: {str(e)}")
        return (
            jsonify(
                {
                    "status": "error",
                    "message": "Failed to retrieve config",
                    "error": str(e),
                }
            ),
            500,
        )


@app.errorhandler(404)
def not_found(error):
    """Handle 404 errors"""
    return (
        jsonify(
            {
                "status": "error",
                "message": "Endpoint not found",
            }
        ),
        404,
    )


@app.errorhandler(500)
def internal_error(error):
    """Handle 500 errors"""
    logger.error(f"Internal server error: {str(error)}")
    return (
        jsonify(
            {
                "status": "error",
                "message": "Internal server error",
            }
        ),
        500,
    )


if __name__ == "__main__":
    logger.info(
        f"Starting ShopEase Chatbot Service on {Config.CHATBOT_HOST}:{Config.CHATBOT_PORT}"
    )
    app.run(
        host=Config.CHATBOT_HOST,
        port=Config.CHATBOT_PORT,
        debug=Config.CHATBOT_DEBUG,
    )
