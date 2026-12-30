# KagZ

**Live:** https://kagz.vercel.app

KagZ is an AI workspace and RAG (retrieval-augmented generation) assistant. Upload your documents and chat with them: instead of scrolling through files to find an answer, you can ask questions in plain language and get responses grounded in your own content.

## The problem

Useful information often sits buried inside documents. Finding a specific detail means opening files and searching manually, and general-purpose chatbots cannot answer questions about your private files. KagZ connects the two: your documents become a searchable knowledge base you can talk to.

## Features

- **Document upload** — add your files to your workspace.
- **Semantic search** — documents are embedded so relevant passages can be found by meaning, not just exact keywords.
- **Chat with your files** — ask questions and get answers based on the content of your uploaded documents (RAG).
- **AI workspace** — a single place to keep and query your documents.

## Tech stack

- **Frontend:** React, TypeScript
- **Backend:** Node.js
- **Vector search:** MongoDB Vector Search with embeddings for semantic retrieval

## Live demo

Try it here: https://kagz.vercel.app
