import { X } from 'lucide-react';
import type { InfoTopic } from './Sidebar';

interface InfoModalProps {
  topic: InfoTopic | null;
  onClose: () => void;
}

const CONTENT: Record<InfoTopic, { title: string; body: string; detail: string }> = {
  about: {
    title: 'About PolyShelf',
    body: 'PolyShelf is a public library of standalone, low-poly Three.js 3D models and interactive dioramas built for React and TypeScript projects.',
    detail:
      'Every model is authored procedurally in code with zero external geometry downloads, making it straightforward to inspect, tweak lighting or weather states, and drop directly into any web application.',
  },
  contact: {
    title: 'Contact & Submissions',
    body: 'Have a low-poly diorama idea or want to contribute a standalone component to the shelf?',
    detail:
      'Follow the 2-step Add New Model Guide in the sidebar to structure your self-contained component file and register it cleanly with Vite raw imports.',
  },
  developer: {
    title: 'Developer Notes',
    body: 'Each component in src/models/items/ ships as an independent TypeScript module requiring only react and three.',
    detail:
      'Scenes use flat-shaded non-indexed vertex colors, ACESFilmic tone mapping, procedural RoomEnvironment reflections, OrbitControls, ResizeObserver sizing, and full GPU resource disposal on unmount.',
  },
};

export function InfoModal({ topic, onClose }: InfoModalProps) {
  if (!topic) return null;
  const info = CONTENT[topic];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="info-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/50"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4">
          <h2
            id="info-modal-title"
            className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            {info.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {info.body}
        </p>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          {info.detail}
        </p>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
