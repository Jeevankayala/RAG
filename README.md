# NexusRAG

A full-stack, multi-user **Retrieval-Augmented Generation (RAG)** web application that lets users upload their own documents (`PDF`, `DOCX`, `TXT`, `MD`) and ask natural-language questions grounded strictly in their uploaded content — with inline source and page citations.

## Features

- **JWT Authentication** — Register, login, and automatic access-token refresh powered by Django REST Framework and SimpleJWT.
- **Per-User Document Vault** — Upload (`PDF`, `DOCX`, `TXT`, `MD`, up to 10 MB), list, and delete documents with duplicate-filename protection per user.
- **End-to-End Ingestion Pipeline** — Loads files via LangChain, splits into overlapping chunks (`1000` chars / `200` overlap), embeds with Google Gemini (`models/gemini-embedding-2`, 768 dimensions), and upserts to Pinecone with `user_id` and `document_id` metadata.
- **Tenant-Isolated Retrieval & Safe Deletion** — Every Pinecone query and delete is scoped with metadata filters so users can only retrieve or remove their own vectors. Vectors are deleted before database records to prevent orphaned embeddings.
- **Grounded Answers with Citations** — Uses `gpt-4o-mini` (`temperature=0`) via LangChain LCEL with a strict grounding prompt, deduplicated source citations, 400-character excerpts, and 1-indexed PDF page numbers.
- **React Workspace UI** — Drag-and-drop file upload sidebar, document status badges, and chat interface with collapsible source citation cards.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Backend | Python 3.12+, Django 6, Django REST Framework, SimpleJWT |
| Database | SQLite (default local setup) |
| AI / Orchestration | LangChain (LCEL), OpenAI `gpt-4o-mini` |
| Embeddings | Google Gemini (`models/gemini-embedding-2`, 768 dims) |
| Vector Store | Pinecone |
| Frontend | React 19, Vite 8, Lucide React |

## Architecture

```text
Ingestion:
  React Upload -> Django API -> Temp File -> LangChain Loader
               -> RecursiveCharacterTextSplitter (1000 / 200)
               -> Gemini Embeddings (768-dim) -> Pinecone Upsert (user_id, document_id, file_name)
               -> SQLite Document status = ready

Query:
  React Chat -> Django API -> Gemini Query Embedding (768-dim)
             -> Pinecone Similarity Search (top_k=3, filter: user_id)
             -> Numbered Context Prompt -> OpenAI gpt-4o-mini (temperature=0)
             -> JSON Response { answer, sources[] }
```

## Project Structure

```text
RAG/
├── RAG/                 # Django project settings & root URL routing
├── accounts/            # User registration, login, and JWT refresh endpoints
├── documents/           # Document model, upload/list/delete views, LangChain & Pinecone services
├── chat/                # Query endpoint and RAG generation service
├── frontend/            # React + Vite web app (proxies /api -> http://127.0.0.1:8000)
├── .env.example         # Environment variable template
├── pyproject.toml       # Python dependencies (uv)
├── requirements.txt     # Python dependencies (pip)
└── manage.py
```

## Prerequisites

- **Python 3.12+** (and optionally [`uv`](https://docs.astral.sh/uv/))
- **Node.js 18+** and `npm`
- API keys for:
  - [OpenAI](https://platform.openai.com/) (LLM answer generation)
  - [Google AI Studio / Gemini](https://aistudio.google.com/) (embeddings)
  - [Pinecone](https://www.pinecone.io/) (vector store)

### Pinecone Index Setup

Create a Pinecone index with:
- **Dimensions:** `768` (matches `models/gemini-embedding-2` output dimensionality)
- **Metric:** `cosine`

## Getting Started

### 1. Clone & Configure Environment

```bash
git clone <your-repo-url>
cd RAG
cp .env.example .env
```

Fill in your API keys and Pinecone index name in `.env`:

```env
SECRET_KEY=replace-with-a-strong-secret-key
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1

OPENAI_API_KEY=your-openai-api-key
GOOGLE_API_KEY=your-google-api-key
PINECONE_API_KEY=your-pinecone-api-key
PINECONE_INDEX_NAME=your-pinecone-index-name
```

> **Note:** `SECRET_KEY` is required when `DEBUG=False`. For local development, leaving `DEBUG=True` allows Django to start with a dev key.

### 2. Backend Setup (Django)

Using `uv`:

```bash
uv sync
uv run python manage.py migrate
uv run python manage.py runserver
```

Or using `pip`:

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

The backend runs at `http://127.0.0.1:8000`.

### 3. Frontend Setup (React + Vite)

In a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

The frontend runs at `http://localhost:3000` and proxies `/api` requests to `http://127.0.0.1:8000` (configured in `frontend/vite.config.js`, so CORS middleware is not required during local development).

## API Endpoints

### Auth (`/api/auth/`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register/` | Public | Register a new user and return JWT tokens |
| `POST` | `/api/auth/login/` | Public | Authenticate user and return JWT tokens |
| `POST` | `/api/auth/token/refresh/` | Public | Exchange a refresh token for a new access token |

### Documents (`/api/documents/`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/documents/` | Bearer JWT | List the authenticated user's documents |
| `POST` | `/api/documents/upload/` | Bearer JWT | Upload, chunk, embed, and index a file (`multipart/form-data`, max 10 MB) |
| `DELETE` | `/api/documents/<id>/` | Bearer JWT | Delete the document's Pinecone vectors and DB record |

### Chat (`/api/chat/`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/chat/query/` | Bearer JWT | Ask a question (`{ "question": "..." }`) and receive `{ "answer": "...", "sources": [...] }` |

## Roadmap (v2 Ideas)

- Automated unit & integration tests (mocked Pinecone/LLM calls)
- Persistent chat history and multi-turn conversational memory
- Async background ingestion (Celery / task queue) for large documents
- Streaming LLM responses
- Hybrid search (dense + BM25) and reranking for improved retrieval accuracy
- RAG evaluation pipeline (faithfulness, answer relevance, context precision)
- Docker Compose setup & production deployment config
