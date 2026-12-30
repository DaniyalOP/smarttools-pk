import { useEffect, useState, type FormEvent } from 'react';
import { StatusBanner } from '../components/ui/StatusBanner';
import { applySeo } from '../utils/seo';

const inputCls =
  'h-11 w-full rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] px-3.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none';

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('Tool Request');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    applySeo({
      title: 'Contact Us – Feedback & Tool Requests | SmartTools PK',
      description: 'Reach out to SmartTools PK with bug reports, feature ideas, or tool requests.',
      canonicalPath: '/contact',
    });
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !email.trim() || !message.trim()) {
      setError('Please complete your name, email address, and message.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    setSubmitted(true);
  };

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <header className="mb-8">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
          Contact Us
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-400">
          Have a tool suggestion, bug report, or feedback? Send a note below.
        </p>
      </header>

      <div className="rounded-2xl border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0D1424] p-6 sm:p-8">
        {submitted ? (
          <div className="space-y-4">
            <StatusBanner variant="success" title="Form validated locally">
              Thank you, {name}. Because SmartTools PK runs as a static client-side app without a configured mail server, please send your prepared draft using your email client if needed.
            </StatusBanner>
            <div className="flex flex-wrap gap-3">
              <a
                href={`mailto:support@smarttoolspk.example?subject=${encodeURIComponent(`[SmartTools PK] ${subject}`)}&body=${encodeURIComponent(`From: ${name} (${email})\n\n${message}`)}`}
                className="inline-flex items-center rounded-lg bg-blue-600 hover:bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors"
              >
                Open in Email App
              </a>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setName('');
                  setEmail('');
                  setMessage('');
                }}
                className="rounded-lg border border-slate-200 dark:border-[#1B263B] px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#152038] cursor-pointer"
              >
                Send Another Note
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {error && <StatusBanner variant="error">{error}</StatusBanner>}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                Full Name
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="Your name" />
              </label>
              <label className="space-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                Email Address
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} placeholder="you@example.com" />
              </label>
            </div>
            <label className="block space-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              Topic
              <select value={subject} onChange={(e) => setSubject(e.target.value)} className={inputCls}>
                <option value="Tool Request">Tool Request</option>
                <option value="Bug Report">Bug Report</option>
                <option value="General Feedback">General Feedback</option>
                <option value="Partnership">Partnership</option>
              </select>
            </label>
            <label className="block space-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              Message
              <textarea
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us what you need..."
                className="w-full rounded-lg border border-slate-200 dark:border-[#1B263B] bg-white dark:bg-[#0A101D] p-3.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </label>
            <button type="submit" className="rounded-lg bg-blue-600 hover:bg-blue-700 px-6 py-2.5 text-sm font-medium text-white transition-colors cursor-pointer">
              Prepare Message
            </button>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Note: No messages are stored on a server. Connecting a backend email handler (e.g. Formspree, Resend, or Express route) enables direct delivery after deployment.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
