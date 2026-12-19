import React, { useState } from 'react';
import { Mail, MapPin, Phone, Clock, Send } from 'lucide-react';
import { api } from '../../api/client';
import { Alert, GlassCard } from '../../components/ui';

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const res = await api.post<{ message: string; ticketRef: string }>('/public/contact', {
        name,
        email,
        message,
      });
      setSuccess(`${res.message} (Reference: ${res.ticketRef.slice(0, 8).toUpperCase()})`);
      setName('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setError((err as Error).message || 'Could not send your message. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
      <div className="text-center max-w-2xl mx-auto mb-12">
        <span className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
          Get In Touch
        </span>
        <h1 className="mt-2 font-display text-3xl sm:text-5xl font-bold text-white">
          Contact Kess Market Live
        </h1>
        <p className="mt-3 text-sm sm:text-base text-slate-400">
          Have a question about packages, account verification, or compliance? Send us a message
          directly and it will be logged with our support desk.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Contact Details */}
        <div className="lg:col-span-5 space-y-5">
          {[
            {
              icon: Mail,
              title: 'Email Support',
              value: '[SUPPORT EMAIL]',
              sub: 'Compliance & Legal: [COMPLIANCE EMAIL]',
            },
            {
              icon: Phone,
              title: 'Phone Line',
              value: '[CONTACT PHONE NUMBER]',
              sub: 'Dedicated desk for verified investors',
            },
            {
              icon: MapPin,
              title: 'Registered Office',
              value: '[COMPANY LEGAL NAME]',
              sub: '[REGISTERED ADDRESS]',
            },
            {
              icon: Clock,
              title: 'Operating Hours',
              value: 'Mon – Fri, 09:00 – 18:00 UTC',
              sub: '24/7 dashboard ticket submission',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <GlassCard key={item.title} className="p-5 flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-400/25 text-emerald-300">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                  <p className="text-sm text-emerald-200 mt-0.5">{item.value}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{item.sub}</p>
                </div>
              </GlassCard>
            );
          })}
        </div>

        {/* Contact Form */}
        <GlassCard className="lg:col-span-7 p-7 sm:p-9">
          <h2 className="font-display text-2xl font-semibold text-white mb-2">Send a Message</h2>
          <p className="text-sm text-slate-400 mb-6">
            All inquiries are securely saved in our database for prompt review.
          </p>

          {success && (
            <Alert variant="success" className="mb-5">
              {success}
            </Alert>
          )}
          {error && (
            <Alert variant="error" className="mb-5">
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="glass-input"
                  placeholder="Jane Doe"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="glass-input"
                  placeholder="jane@example.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Message</label>
              <textarea
                required
                minLength={10}
                rows={6}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="glass-input resize-y"
                placeholder="Tell us how we can assist you..."
              />
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full sm:w-auto px-8">
              <Send className="h-4 w-4" />
              {submitting ? 'Sending...' : 'Send Message'}
            </button>
          </form>
        </GlassCard>
      </div>
    </div>
  );
}
