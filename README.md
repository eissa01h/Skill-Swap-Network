# 🔄 Skill Swap Network

[![Build Status](https://img.shields.io/badge/build-passing-brightgreen.svg)]()
[![Tests](https://img.shields.io/badge/tests-42%2F42%20passing-brightgreen.svg)]()
[![Java](https://img.shields.io/badge/Java-17+-orange.svg)]()
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.3.5-brightgreen.svg)]()
[![React](https://img.shields.io/badge/React-18.3-blue.svg)]()
[![Vite](https://img.shields.io/badge/Vite-6.0-purple.svg)]()
[![Database](https://img.shields.io/badge/PostgreSQL-15%20(Supabase)-336791.svg)]()
[![Security](https://img.shields.io/badge/Security-BCrypt%20%7C%20JWT%20%7C%20RBAC-red.svg)]()

> A modern, full-stack peer-to-peer knowledge and skill-sharing web application developed for the Software Engineering project.
>
> **Status:** This project is **not currently deployed** to a live public URL (previous Vercel/cloud hosting has been taken offline). Follow the [Quick Start (Local Development)](#-quick-start-local-development) steps below to run it locally.

---

## 🌟 Overview

**Skill Swap Network** enables members to exchange skills in a direct, credit-less, payment-free peer-to-peer barter ecosystem. Whether teaching conversational Spanish in exchange for web development mentorship, or swapping guitar lessons for digital photography, users discover complementary partners through a two-way reciprocal barter algorithm, negotiate agreements, schedule lessons, and build verified reputation trust.

### Key Highlights
- **Strict Non-Monetary Policy (NFR-07):** Zero currencies, subscriptions, credits, or transaction fees. Pure bilateral skill barter.
- **Two-Way Reciprocal Barter Matching:** Prioritizes mutual barter pairs ($A \text{ teaches } B \land B \text{ teaches } A$) with compatibility percentages and transparent reasoning.
- **Production Authentication (Supabase / Spring Boot):** Real email and password registration and login with session persistence. Every new registrant is a **Member** by default.
- **Exclusive Administrator Governance:** Platform administration and moderation portals are strictly protected for the designated administrator (`eissa.ej05@gmail.com`), enforced by double-layer UI route guards and backend security rules.
- **Comprehensive Security:** BCrypt password hashing, stateless JWT with blacklist logout, sliding-window rate limiting on login/registration, and strict public profile data stripping.
- **Instant Local Preview:** Runs locally out of the box with `npm run dev` using built-in local persistence, with optional Spring Boot + PostgreSQL backend support.

---

## 📐 System Architecture

The application implements a decoupled, strict **Three-Layer Architecture**:

```mermaid
flowchart TD
    subgraph Presentation_Layer["Presentation Layer (Cloudflare Pages)"]
        UI["React 18 + Vite 6 Single Page App"]
        Router["React Router v6 (Protected & Admin Guards)"]
        Client["Centralized Fetch API Client + Supabase Client"]
        AuthCtx["AuthContext (Real Session & Role State)"]
    end

    subgraph Business_Layer["Application Layer (Render Free Tier)"]
        Gateway["Reverse Proxy & Rate Limiter (HTTP 429)"]
        Security["Spring Security 6 (JWT + BCrypt Filter Chain)"]
        Controllers["10 REST API Controllers (/api/v1/*)"]
        Services["10 Domain Business Services"]
        Repos["14 Spring Data JPA Repositories"]
    end

    subgraph Persistence_Layer["Database Layer (Supabase Free Tier)"]
        Flyway["Flyway Automated Migration Runner (V1 DDL)"]
        Postgres[("PostgreSQL 15 Relational Database")]
        Constraints["Integrity Rules (Foreign Keys, Checks, Unique)"]
    end

    UI --> Router
    Router --> Client
    Client -->|REST JSON + Bearer JWT| Gateway
    Gateway --> Security
    Security --> Controllers
    Controllers --> Services
    Services --> Repos
    Repos --> Postgres
    Flyway --> Postgres
```

---

## 🚀 Technology Stack

| Layer | Technologies | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 18, Vite 6, JavaScript (ES6+), HTML5, CSS3 Tokens | Ultra-fast client-side SPA with custom design system. |
| **Backend** | Java 17+, Spring Boot 3.3.5, Spring Web, Spring Security, Data JPA | Layered REST API handling business logic and access control. |
| **Database** | PostgreSQL 15, Supabase, Flyway Migrations | Relational persistence with ACID transactions and integrity constraints. |
| **Security** | BCrypt, JJWT (0.12.6), Sliding-Window Rate Limiter | Secure salted password hashing, signed tokens, clickjacking protection. |
| **DevOps & Hosting** | Local Vite / Spring Boot (`render.yaml` & Docker configs included) | Runs locally; optional cloud deployment configurations are included for reference. |

---

## 📋 SRS Requirements Traceability

The system fulfills all 13 Functional Requirements, 8 User Stories, and 7 Non-Functional Requirements:

- **FR-01: User Account Management** — BCrypt registration, JWT login, token blacklist logout.
- **FR-02: User Profile Management** — Private profile updates, sanitized public profile viewing.
- **FR-03: Teaching Skill Management** — Inventory CRUD, case-insensitive duplicate skill rejection.
- **FR-04: Learning Skill Management** — Goal CRUD, priority tags, duplicate goal rejection.
- **FR-05: Search & Filter** — Keyword search, category filter, rating filter, empty state UI.
- **FR-06: Skill Matching & Recommendations** — Two-way reciprocal barter algorithm with match scores.
- **FR-07: Exchange Request Management** — Barter proposals with self-swap and same-skill prevention.
- **FR-08: Request Status Management** — `PENDING` $\rightarrow$ `ACCEPTED` / `DECLINED` / `CANCELLED` state machine.
- **FR-09: Communication & Lesson Arrangement** — Direct chat threads, virtual lesson scheduling.
- **FR-10: Exchange Completion Management** — Session counter progress meters, dual completion sign-off.
- **FR-11: Ratings & Feedback Submission** — Post-completion 1–5 star reviews, duplicate feedback rejection.
- **FR-12: Profile & Feedback Viewing** — Verified peer review displays, aggregated trust scores.
- **FR-13: Administration & Content Moderation** — Safety reporting, admin queue, account suspension.

---

## 🛠️ Quick Start (Local Development)

### Prerequisites
- **Node.js:** v18+ (v20+ recommended)
- **Java JDK:** 17 or higher
- **Git**

### 1. Clone Repository
```bash
git clone https://github.com/eissa01h/Skill-Swap-Network.git
cd Skill-Swap-Network
```

### 2. Run Frontend
```bash
cd frontend
npm install
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

### 3. Run Backend (Optional — Frontend features built-in fallback for instant offline preview)
Requires a running PostgreSQL database and environment variables (`DB_PASSWORD`, and `JWT_SECRET` of at least 32 bytes; see `.env.example` or `backend/.env.example`):
```bash
cd ../backend
# macOS / Linux
./mvnw spring-boot:run
# Windows PowerShell
.\mvnw.cmd spring-boot:run
```
Backend runs on `http://localhost:8080/api/v1`. API documentation is available at `http://localhost:8080/swagger-ui.html`.

### 4. Execute Automated Test Suites

- **Frontend Mock Layer Tests (Node.js):**
  ```bash
  node --test test/*.test.js
  ```
  Executes all 42 tests against `frontend/src/services/mockApi.js` (functional requirements, user stories, non-functional requirements, and edge cases).

- **Spring Boot Backend Tests (JUnit 5, Mockito & MockMvc):**
  ```bash
  cd backend
  ./mvnw test      # macOS / Linux
  .\mvnw.cmd test  # Windows PowerShell
  ```
  Executes all 33 tests covering Spring Security (`AuthAndAdminMockMvcTest`), service business rules, role-based authorization, rate limiting, and access control.

---

## ☁️ Deployment Status & Reference Architecture

> **Note:** The hosted web app is **no longer deployed**. The table below documents the reference free-tier architecture if you choose to self-host it later.

| Service | Provider | Configuration | Status |
| :--- | :--- | :--- | :---: |
| **Frontend SPA** | Local Vite / Static Host | `cd frontend && npm run build` $\rightarrow$ Output `dist` | **Local Only** |
| **Backend API** | Local Spring Boot / Render | `backend/Dockerfile` & `render.yaml` included for reference | **Optional / Local** |
| **PostgreSQL DB** | Local PostgreSQL / Supabase | Managed or local PostgreSQL with Flyway migrations | **Optional / Local** |

---

## 📚 Complete Project Documentation

All design, architectural, testing, and deployment documents are maintained in the [`docs/`](docs/) directory:

1. [Architecture & SRS Mapping](docs/architecture.md)
2. [Database Design & ER Diagrams](docs/database-design.md)
3. [REST API Documentation](docs/api-documentation.md)
4. [Security & Privacy Guide](docs/security.md)
5. [Test Cases Specification](docs/test-cases.md)
6. [Test Execution Results](docs/test-results.md)
7. [Requirements Traceability Matrix (RTM)](docs/requirements-traceability-matrix.md)
8. [Final QA Report](docs/qa-report.md)
9. [Free-Tier Deployment Guide](docs/deployment-guide.md)
10. [Local Development & Setup Guide](docs/setup-guide.md)
11. [Final Project Handover Document](docs/handover.md)
12. [Development Progress Log](docs/progress.md)

---

## 📄 License
This project was developed for the Software Engineering course curriculum. Code released under the [MIT License](LICENSE).
