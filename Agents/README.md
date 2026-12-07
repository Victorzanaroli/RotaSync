<div align="center">

# 🤖 IA-Dev-Agents

**Structured AI Engineering Agents for End-to-End Software Development**

[![License: MIT](https://img.shields.io/badge/License-MIT-2563EB?style=for-the-badge)](./LICENSE)
[![Methodology](https://img.shields.io/badge/Methodology-Clean%20Arch%20%7C%20DDD%20%7C%20TDD-0F172A?style=for-the-badge)](#core-engineering-principles)
[![Agents](https://img.shields.io/badge/Agents-4%20Playbooks-1D4ED8?style=for-the-badge)](#available-agents)
[![Status](https://img.shields.io/badge/Status-Active-0284C7?style=for-the-badge)](#evolution--roadmap)

*Turn Information Systems engineering practices into actionable, modular AI playbooks—eliminating unstructured "vibe coding" across Web and Mobile projects.*

[Overview](#-overview) •
[Workflow](#-end-to-end-workflow) •
[Available Agents](#-available-agents) •
[Getting Started](#-getting-started) •
[Prompt Recipes](#-prompt-recipes) •
[Principles](#-core-engineering-principles)

</div>

---

## 📌 Overview

Generic prompts often lead AI coding assistants to skip requirements, mix business logic with UI, ignore usability, and ship fragile architectures. **IA-Dev-Agents** solves this by packaging core **Information Systems** coursework into self-explanatory Markdown playbooks.

Each file in `agents/` works simultaneously as:
1. **A System Prompt** that gives AI assistants a clear senior role, strict architectural boundaries, and kickoff questions.
2. **A Step-by-Step Engineering Manual** with templates, checklists, and anti-bug reference tables.

Drop the `agents/` folder into any new repository so your AI assistant follows the exact same academic and industry-grade workflow from day one.

---

## 🔄 End-to-End Workflow

The agents are designed to work in sequence—or independently—covering the complete software lifecycle:

```text
┌────────────────────────────────────┐
│  1. Requirements & UML 2 Modeling  │  ──►  agent-software-engineering.md
│     RF/RNF • Use Cases • BCE • UML │
└─────────────────┬──────────────────┘
                  ▼
┌────────────────────────────────────┐
│  2. Interaction Design & UX/UI     │  ──►  agent-design.md
│     Personas • Flows • 5 UI States │
└─────────────────┬──────────────────┘
                  ▼
┌────────────────────────────────────┐
│  3. Architecture, Code & Delivery  │  ──►  agent-web.md  /  agent-mobile.md
│     Clean Arch • DDD • TDD • CI/CD │
└────────────────────────────────────┘
