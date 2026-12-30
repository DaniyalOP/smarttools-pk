import type { ToolFaq } from '../types/tool';

export const HOMEPAGE_FAQS: ToolFaq[] = [
  {
    question: 'Are the tools on SmartTools PK really free to use?',
    answer: 'Yes. Every working utility on SmartTools PK is free to use without sign-up, account creation, or daily file quotas.',
  },
  {
    question: 'Are my files uploaded to a remote server?',
    answer: 'No. Image, PDF, text, developer, archive, audio, and video utilities run directly inside your browser using native Web APIs and client-side libraries. Your files stay on your device.',
  },
  {
    question: 'Why are a few tools marked as Coming Soon or Limited?',
    answer: 'Operations such as strong PDF encryption/unlocking, native MP3 encoding from WAV, and full H.264 video compression cannot be performed reliably in pure browser JavaScript without dedicated WebAssembly encoders or a backend server. Rather than pretending they work, we clearly label those limits.',
  },
  {
    question: 'Does SmartTools PK work on mobile phones and tablets?',
    answer: 'Yes. Every category directory and tool workspace adapts to mobile, tablet, and desktop screens with touch-friendly controls and dark/light theme support.',
  },
  {
    question: 'What file size limits apply?',
    answer: 'Because processing runs in your browser memory, we enforce sensible per-tool limits (typically 25 MB for images, 50 MB for PDFs, and 40–100 MB for audio/video) to keep your tab responsive.',
  },
  {
    question: 'Can I request a new tool or report a bug?',
    answer: 'Yes. Visit the Contact page to send tool requests, bug reports, or feedback directly.',
  },
];
