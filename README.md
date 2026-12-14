# Explain My Codebase
### GitHub repository architecture and interactive learning

Run `START_APP.bat` on Windows with Node.js, npm and Python installed. For manual setup, run `npm ci` and `npm run build` in `frontend/` before starting the backend. The homepage and [interactive sample](http://127.0.0.1:8000/demo) are public. The analyzer requires Supabase authentication. See [Phase 2 setup and verification](PHASE_2.md). The [personal workspace](PHASE_3.md) also requires the workspace migration. Sign in to manage focus sessions, learning targets, saved public repositories and analysis history.

**Understand any codebase without getting lost in hundreds of files.**

[Live Demo](https://explain-my-codebase-v7xg.vercel.app/) | [GitHub Repository](https://github.com/Dhitimahajan/Explain-my-Codebase)

The Phase 1 workspace downloads a public GitHub repository or scans an allowed local folder. Explore its files by category, inspect a source-backed Python call site, and ask questions with clickable file and line citations.

Local mode uses a deterministic search index and source excerpts. With a configured Anthropic or OpenAI client, the copilot can send selected excerpts and the question to that provider for a generated answer. The answer bubble identifies the provider that actually answered. [Phase 1 verification and limitations](PHASE_1.md)

---

## Table of Contents

- [Key Features](#key-features)
- [System Architecture](#system-architecture)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Testing](#testing)
- [Deployment](#deployment)
- [Use Cases](#use-cases)
- [Future Enhancements](#future-enhancements)
- [License](#license)

---

## Key Features

### 1. Intelligent Repository Ingestion

- Supports public GitHub repositories and local project ingestion.
- Downloads public GitHub ZIP archives into a staging directory.
- Filters by file type, size and directory.
- Automatically indexes repository contents for intelligent retrieval.

### 2. Automated Architecture Detection

Automatically categorizes project files into path-based categories:

| Layer | Components Identified |
|---|---|
| Frontend | Pages, Components, Hooks, UI |
| Backend | Routers, Controllers, Handlers, Endpoints |
| Authentication | JWT, OAuth, Sessions, Middleware |
| Database | Models, Schemas, Migrations, ORM |
| Services | External APIs, Helpers, Workers, Tasks |
| DevOps & Configuration | Docker, CI/CD, Environment Configs |

### 3. Dynamic Architecture Visualization

- Generates interactive Mermaid.js architecture flowcharts.
- Groups scanned files by their paths.
- Shows a static call site when the Python parser finds one.
- Converts complex application structures into understandable visual representations.

### 4. Hybrid Retrieval & RAG Engine

Implements a hybrid retrieval pipeline combining:

- **TF-IDF Vector Search:** Ranks chunks by cosine similarity over local TF-IDF features.
- **BM25 Lexical Search:** Matches exact keywords, identifiers, and technical terms.
- **Reciprocal Rank Fusion (RRF):** Combines retrieval rankings to improve context selection.

### 5. Interactive Codebase Copilot

Ask natural-language questions about any ingested repository, such as:

- Where does user authentication happen?
- How does an incoming API request reach the database?
- Which services communicate with external APIs?
- What happens when a user submits a form?

Depending on the available source, the copilot provides:

- Source excerpts and explanations of matching definitions and statements.
- A call expression and its source location for supported flow questions.
- Clickable file and line-level citations.

### 6. Interactive Code Viewer

- Syntax highlighting powered by Prism.js.
- Navigation to a highlighted line range.
- Support for 15+ programming languages.
- Direct navigation from AI-generated citations to relevant source code.

### 7. Modern Developer Experience

- Warm minimalist interface inspired by modern developer tools.
- Ivory and off-white backgrounds with sage green accents.
- Responsive dashboard and intuitive navigation.
- Clean visual hierarchy and accessible contrast.

---

## System Architecture

The application follows a modular architecture consisting of repository ingestion, source-code processing, hybrid retrieval, AI reasoning, and visualization.

```mermaid
flowchart TD
    A[GitHub Repository / Local Project] --> B[Repository Ingestion]
    B --> C[File Type and Size Filtering]
    C --> D[Code Parsing and Indexing]
    D --> E[Hybrid Retrieval Engine]

    E --> F[TF-IDF Vector Search]
    E --> G[BM25 Lexical Search]

    F --> H[Reciprocal Rank Fusion]
    G --> H

    H --> I[Context-Aware Code Retrieval]
    I --> J[AI Codebase Copilot]

    J --> K[Architecture Explanations]
    J --> L[Mermaid Diagrams]
    J --> M[File and Line Citations]

    M --> N[Interactive Code Viewer]
    K --> O[Developer Dashboard]
    L --> O
    N --> O
```

---

## Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| Backend | Python, FastAPI | Asynchronous REST API and backend processing |
| AI & Reasoning | Configurable Anthropic and OpenAI clients, local source analysis | Code understanding and architectural reasoning |
| Retrieval | BM25, TF-IDF Vector Search, RRF | Hybrid semantic and lexical retrieval |
| Frontend | HTML5, Tailwind CSS, JavaScript, React/TypeScript | React pages and the integrated analyzer |
| Visualization | Mermaid.js | Architecture and sequence diagrams |
| Code Viewer | Prism.js | Multi-language syntax highlighting |
| Deployment | Vercel, Render, Docker | Application deployment |

---

## Getting Started

### Prerequisites

- Python 3.10 or higher
- Git
- pip

### 1. Clone the Repository

```bash
git clone https://github.com/Dhitimahajan/Explain-my-Codebase.git
cd Explain-my-Codebase
```

### 2. Create a Virtual Environment

```bash
python -m venv .venv
```

**Windows:**

```bash
.venv\Scripts\activate
```

**macOS / Linux:**

```bash
source .venv/bin/activate
```

### 3. Install Dependencies

```bash
pip install -r requirements.txt
```

### 4. Configure Environment Variables (Optional)

Create a `.env` file using `.env.example` as a reference.

```env
ANTHROPIC_API_KEY=your_anthropic_api_key
OPENAI_API_KEY=your_openai_api_key
PORT=8000
HOST=0.0.0.0
```

External API keys are optional. The application includes a local architectural reasoning engine for exploring repositories without external LLM credentials.

### 5. Run the Application

```bash
python run.py
```

Alternatively, Windows users can launch:

```bash
START_APP.bat
```

Open your browser and visit:

```text
http://localhost:8000
```

---

## Testing

Verify the repository processing pipeline:

```bash
python backend/tests/test_pipeline.py
```

Run the complete Phase 1 verification from the project environment:

```bash
python -m pip install -r requirements-dev.txt
python verification/verify_phase_one.py --live --browser
```

---

## Deployment

Explain My Codebase supports multiple deployment environments.

### Vercel

The project includes a `pyproject.toml` configuration:

```toml
[tool.vercel]
entrypoint = "backend.app.main:app"
```

Select the repository in Vercel, choose the **Other** framework preset, configure optional API keys, and deploy.

### Render

Use the included `render.yaml` Blueprint configuration to deploy the application.

### Docker

```bash
docker build -t explain-my-codebase .
docker run -p 8000:8000 explain-my-codebase
```

---

## Use Cases

- **New Developers:** Understand unfamiliar repositories and navigate large codebases faster.
- **Software Engineers:** Trace API requests, authentication flows, and database interactions.
- **Students:** Learn real-world software architecture through interactive visualizations.
- **Development Teams:** Accelerate codebase onboarding and architectural exploration.
- **Open-Source Contributors:** Understand project structure before contributing.

---

## Future Enhancements

- Support for private GitHub repositories through secure authentication.
- Dependency graph analysis and cross-module relationship detection.
- More advanced code execution and debugging insights.
- Collaborative codebase exploration.
- Extended language and framework support.

---

## License

This project is licensed under the [MIT License](LICENSE).

---

<p align="center">
  <b>Built to make complex codebases easier to understand.</b>
  <br/>
  Explore. Visualize. Understand.
  <br/><br/>
  <a href="https://explain-my-codebase-v7xg.vercel.app/">Live Demo</a>
  &nbsp; | &nbsp;
  <a href="https://github.com/Dhitimahajan/Explain-my-Codebase">Source Code</a>
</p>

## V2 foundation

The Windows startup instructions, current test results and remaining limits are in [PHASE_1.md](PHASE_1.md). The roadmap and development rules are in [AGENTS.md](AGENTS.md).
