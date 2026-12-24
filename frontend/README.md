# FlowSpace Frontend

FlowSpace frontend built with **React, Vite, JavaScript, and Tailwind CSS v4**.

## Requirements

- Node.js 22.12 or newer
- npm 10 or newer

## Setup

```bash
npm install
npm run dev
```

Vite runs at `http://localhost:5173`.

## Production build

```bash
npm run build
npm run preview
```

## Project structure

```text
src/
├── components/
│   └── ui/
│       └── button.jsx
├── lib/
│   └── utils.js
├── App.jsx
├── index.css
└── main.jsx
index.html
vite.config.js
```

The backend is intentionally separate and will be created with Django REST Framework.
