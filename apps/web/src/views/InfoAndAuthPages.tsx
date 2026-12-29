import React, { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { useAqili } from '../context/AqiliContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { AqiliLogo } from '../components/AqiliLogo.tsx';
import { AqiliSelect } from '../components/StyledPickers.tsx';

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { login, register, navigate } = useAqili();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [activateWriter, setActivateWriter] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        const u = await login(email, password);
        if (u.roles.includes('writer')) navigate('/writer');
        else navigate('/reader');
      } else {
        await register({ name, email, password, activateWriter });
        navigate(activateWriter ? '/writer' : '/reader');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1040px] px-6 md:px-12 py-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
      <div className="lg:col-span-5 space-y-6">
        <AqiliLogo variant="full" size="md" />
        <h1 className="text-[32px] font-extrabold tracking-[-0.03em] leading-[1.1]">
          {mode === 'login' ? 'Sign in to one connected account.' : 'Join AQILI as a reader and writer.'}
        </h1>
        <p className="text-[14px] leading-relaxed text-[#5C5C63] dark:text-[#B5B5B5]">
          One AQILI identity unlocks your cross-device library, audiobook playback sync, wishlist, and optional Writer Studio.
        </p>
        <div className="pt-4 border-t border-[#E2E2E6] dark:border-[#262626] text-[12.5px] text-[#6E6E74] dark:text-[#B5B5B5] space-y-1.5">
          <div>Protected sessions · Encrypted Paystack checkout</div>
          <div>100% human-authored ebooks and studio audiobooks</div>
        </div>
      </div>

      <div className="lg:col-span-7 bg-[#FFFFFF] dark:bg-[#0A0A0A] border border-[#E6E8EF] dark:border-[#262626] rounded-[28px] p-8 md:p-10 card-depth-shadow">
        <div className="flex gap-6 pb-6 border-b border-[#ECEBE7] dark:border-[#262626] mb-6">
          <button
            type="button"
            onClick={() => navigate('/login')}
            className={`text-[14px] font-bold pb-1 cursor-pointer ${
              mode === 'login'
                ? 'text-[#141414] dark:text-[#FFFFFF] border-b-2 border-[#CF432E] dark:border-[#F4B49C]'
                : 'text-[#787880]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => navigate('/register')}
            className={`text-[14px] font-bold pb-1 cursor-pointer ${
              mode === 'register'
                ? 'text-[#141414] dark:text-[#FFFFFF] border-b-2 border-[#CF432E] dark:border-[#F4B49C]'
                : 'text-[#787880]'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-[12px] font-semibold mb-1.5">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Samuel Mwangi"
                className="w-full h-11 px-3.5 rounded-xl bg-[#F6F6F8] dark:bg-[#000000] border border-[#E2E2E6] dark:border-[#262626] text-[14px] focus:outline-none focus:border-[#CF432E] dark:focus:border-[#F4B49C]"
              />
            </div>
          )}

          <div>
            <label className="block text-[12px] font-semibold mb-1.5">Email Address</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
              className="w-full h-11 px-3.5 rounded-xl bg-[#F6F6F8] dark:bg-[#000000] border border-[#E2E2E6] dark:border-[#262626] text-[14px] focus:outline-none focus:border-[#CF432E] dark:focus:border-[#F4B49C]"
            />
          </div>

          <div>
            <label className="block text-[12px] font-semibold mb-1.5">Password</label>
            <input
              type="password"
              required
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              minLength={mode === 'register' ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Your password'}
              className="w-full h-11 px-3.5 rounded-xl bg-[#F6F6F8] dark:bg-[#000000] border border-[#E2E2E6] dark:border-[#262626] text-[14px] focus:outline-none focus:border-[#CF432E] dark:focus:border-[#F4B49C]"
            />
          </div>

          {mode === 'register' && (
            <label className="flex items-start gap-3 pt-2 cursor-pointer">
              <input
                type="checkbox"
                checked={activateWriter}
                onChange={(e) => setActivateWriter(e.target.checked)}
                className="mt-1 accent-[#CF432E] dark:accent-[#F4B49C]"
              />
              <span className="text-[13px] text-[#52525B] dark:text-[#D4D4D4]">
                Also activate my <strong>Writer Studio</strong> with a 14-day free trial (human-authored original works only).
              </span>
            </label>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-[#FEECEB] dark:bg-[#1D080D] border border-[#F43F5E] text-[#A42525] dark:text-[#FB7185] text-[13px]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full h-12 rounded-xl bg-[#141414] hover:bg-[#CF432E] dark:bg-[#F4B49C] dark:text-[#000000] dark:hover:bg-[#F7C5B2] text-white text-[13px] font-bold transition-colors disabled:opacity-60 cursor-pointer"
          >
            {busy ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create AQILI Account'}
          </button>
        </form>
      </div>
    </div>
  );
}

interface PolicySection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

const TERMS_SECTIONS: PolicySection[] = [
  {
    id: 'accounts',
    heading: '1. Accounts, Eligibility & Access',
    paragraphs: [
      'By creating an AQILI account or purchasing content, you agree to provide accurate identity information, protect your login credentials, and comply with applicable laws in your jurisdiction.',
      'One AQILI account supports reading, audiobook listening, community award voting, and optional Writer Studio publishing. You are responsible for all activity carried out through your credentials.',
    ],
  },
  {
    id: 'human-authenticity',
    heading: '2. Zero Tolerance for AI-Generated Books & Audio',
    paragraphs: [
      'AQILI exists exclusively to celebrate authentic human authorship and narration. Writers and publishers MUST NOT upload, sell, or distribute books, chapters, poetry, translations, or audiobook narration generated by artificial intelligence or synthetic voice cloning tools.',
      'Every submission submitted for editorial review requires an explicit Human-Authored Attestation. Submissions found to contain undisclosed or synthetic AI-generated content will be immediately unpublished, disqualified from awards, and may result in permanent account revocation without refund of listing fees.',
    ],
  },
  {
    id: 'licensing',
    heading: '3. Digital Distribution License & Reader Continuity',
    paragraphs: [
      'Writers retain full ownership of their original copyright while granting AQILI a non-exclusive, worldwide digital license to host, sample, sell, stream, and deliver purchased ebooks and audiobooks to readers.',
      'Purchased reader entitlements remain accessible under platform continuity terms unless a title is removed due to verified copyright infringement or legal order.',
    ],
  },
  {
    id: 'payments',
    heading: '4. Pricing, Paystack Payments & Award Voting',
    paragraphs: [
      'All catalog purchases, writer subscriptions, advertising bookings, and community award votes are calculated server-side in integer minor currency units (USD cents or KES cents) and settled through Paystack (Card, M-Pesa, or Bank Transfer).',
      'Community Writer Award votes cost $2.00 USD or KES 20 per vote (unless configured otherwise by administration per category). Paid votes directly fund contestant prizes, gifts, and global rising-writer support programs and are non-refundable once verified.',
    ],
  },
  {
    id: 'monetization',
    heading: '5. Writer Monetization, Payouts & Verification',
    paragraphs: [
      'To unlock commercial payouts and verified creator status, writers must complete AQILI’s four-gate monetization verification: Legal Identity Verification, Tax Information Compliance, Payout Account Verification (M-Pesa or Bank), and Original Human-Work Clearance.',
      'Commissions and payout transfers are recorded with Paystack transfer references inside the writer and admin ledgers. AQILI may place a temporary hold on payouts linked to active copyright claims or chargeback disputes.',
    ],
  },
  {
    id: 'ads',
    heading: '6. Advertising & Sponsored Content',
    paragraphs: [
      'Advertisers booking sponsorship slots via Advertise with AQILI agree to accurate, lawful, non-deceptive messaging. All advertising campaigns undergo administrative review prior to publication and may be paused or rejected if they violate community or copyright standards.',
    ],
  },
  {
    id: 'revocation',
    heading: '7. Moderation, Unpublishing & Account Revocation',
    paragraphs: [
      'AQILI reserves the right to unpublish any ebook or audiobook, suspend subscriptions, or permanently revoke user and writer accounts in response to copyright infringement, plagiarism, AI-generated content violations, payment fraud, or abusive behavior.',
      'Appeals regarding account revocation or content removal may be directed to lteaqili@gmail.com with supporting proof of authorship or rights.',
    ],
  },
];

const DATA_PRIVACY_SECTIONS: PolicySection[] = [
  {
    id: 'collected',
    heading: '1. Information We Collect',
    paragraphs: [
      'We collect only the information needed to deliver, secure, and improve AQILI across reading, listening, publishing, awards, and monetization.',
    ],
    bullets: [
      'Account Data: Name, email address, hashed password credentials, preferred currency (USD/KES), language, and role assignments.',
      'Reader Library Data: Purchased entitlements, reading progress, listening timestamps, bookmarks, highlights, notes, follows, and wishlists.',
      'Writer & Monetization Verification Data: Public author bio and portrait, country, masked last-4 government ID and tax identifiers, masked payout channel details, and authorship declarations.',
      'Transaction & Voting Records: Paystack payment references, order totals, commissions, payout transfer codes, and award vote receipts (raw card numbers are never stored on AQILI servers).',
      'Support & Moderation Records: Messages submitted through Help, Copyright Takedown reports, and editorial audit logs.',
    ],
  },
  {
    id: 'use',
    heading: '2. How We Use Your Data',
    paragraphs: [
      'We use your information strictly to authenticate sessions, synchronize ebooks and audiobooks across devices, process Paystack payments and writer payouts, verify copyright and human authorship, prevent fraud, operate award voting, and respond to support requests.',
      'We never sell your personal reading history, email address, or identity verification documents to third-party data brokers.',
    ],
  },
  {
    id: 'reader-privacy',
    heading: '3. Strict Reader Privacy Protection',
    paragraphs: [
      'Independent writers on AQILI only receive aggregated publication analytics—such as total views, acquisitions, listening hours, and revenue totals. Individual readers’ private highlights, notes, email addresses, and personal reading logs are never exposed to authors.',
    ],
  },
  {
    id: 'storage-security',
    heading: '4. Data Security, Masking & Retention',
    paragraphs: [
      'Passwords are hashed with cryptographic scrypt and per-user salts. Sensitive verification numbers (government IDs, tax IDs, and payout account numbers) are masked to store only the trailing 4 digits in application storage. Revoked session tokens are invalidated immediately through server-side token revocation lists.',
      'Operational audit logs, tax-relevant payout ledgers, and copyright resolution histories are retained for legal and accounting compliance.',
    ],
  },
  {
    id: 'cookies',
    heading: '5. Local Preferences & Session Controls',
    paragraphs: [
      'AQILI uses minimal browser storage solely for essential preferences such as dark/light theme, preferred currency (USD/KES), audio player dock size, and session-level dismissal of reader engagement prompts.',
    ],
  },
  {
    id: 'rights',
    heading: '6. Your Data Rights & Requests',
    paragraphs: [
      'Depending on your region (including Kenya’s Data Protection Act, GDPR, and comparable global frameworks), you have the right to access, correct, export, restrict, or request deletion of your personal data.',
      'To exercise your privacy rights or request an account data export, contact our data protection team at lteaqili@gmail.com.',
    ],
  },
];

const COPYRIGHT_SECTIONS: PolicySection[] = [
  {
    id: 'human-only',
    heading: '1. Authentic Human Creation Mandate',
    paragraphs: [
      'Every manuscript, ebook, poetry collection, and studio audiobook published on AQILI must be authored, edited, and narrated by real humans. Automated AI prose generation, scraped compilations, and synthetic AI voice cloning are strictly forbidden.',
      'Books flagged as suspected AI content are held from sale while our editorial team conducts a human authenticity review. Confirmed AI-generated uploads are permanently unpublished.',
    ],
  },
  {
    id: 'ownership',
    heading: '2. Copyright Ownership & Warranties',
    paragraphs: [
      'By submitting content to AQILI, you warrant that you are the sole creator or hold valid written licensing rights covering all text, cover artwork, music beds, and audio recordings included in the release.',
    ],
  },
  {
    id: 'takedown',
    heading: '3. Formal Takedown & Notice Procedure',
    paragraphs: [
      'If you believe a book, audiobook, cover image, or sponsor placement infringes your copyright—or violates our zero-AI authenticity policy—submit a formal report using the form below. Our moderation queue reviews claims immediately and can unpublish disputed works while investigating.',
    ],
  },
  {
    id: 'strikes',
    heading: '4. Repeat Infringers & Account Revocation',
    paragraphs: [
      'Confirmed copyright infringement or repeated submission of unauthorized or AI-generated content results in copyright strikes, immediate unpublishing of affected works, forfeiture of pending unauthorized earnings, and permanent account revocation.',
    ],
  },
];

export function StaticInfoPage({
  kind,
}: {
  kind: 'about' | 'help' | 'terms' | 'privacy' | 'data-policy' | 'copyright';
}) {
  const { toast, user, publications, navigate } = useAqili();
  const [userEmail, setUserEmail] = useState(user?.email || '');
  const [userName, setUserName] = useState(user?.name || '');
  const [topic, setTopic] = useState('Reader Support');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [concernType, setConcernType] = useState<'copyright' | 'ai_generated'>('copyright');
  const [targetTitle, setTargetTitle] = useState('');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (user?.email) setUserEmail((prev) => prev || user.email);
    if (user?.name) setUserName((prev) => prev || user.name);
  }, [user?.email, user?.name]);

  const submitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/support', {
        method: 'POST',
        body: JSON.stringify({
          userName: userName || user?.name || 'Visitor',
          userEmail,
          topic,
          subject,
          message,
        }),
      });
      setSent(true);
      setSubject('');
      setMessage('');
      toast('Support request submitted', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to send message', 'error');
    }
  };

  const submitCopyrightReport = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/copyright-reports', {
        method: 'POST',
        body: JSON.stringify({
          reporterName: userName || user?.name || 'Rights Holder',
          reporterEmail: userEmail,
          targetTitle,
          concernType,
          reason: message,
        }),
      });
      setSent(true);
      setTargetTitle('');
      setMessage('');
      toast('Copyright / authenticity report logged for review', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to submit report', 'error');
    }
  };

  const titles: Record<typeof kind, string> = {
    about: 'About AQILI',
    help: 'Help & Support Centre',
    terms: 'Terms & Conditions',
    privacy: 'Privacy Policy',
    'data-policy': 'Data Policy & Reader Protection',
    copyright: 'Copyright, Human Authenticity & Takedown Policy',
  };

  const policySections =
    kind === 'terms'
      ? TERMS_SECTIONS
      : kind === 'privacy' || kind === 'data-policy'
        ? DATA_PRIVACY_SECTIONS
        : kind === 'copyright'
          ? COPYRIGHT_SECTIONS
          : null;

  return (
    <div className="mx-auto max-w-[900px] px-6 md:px-12 py-14 space-y-10">
      <div className="space-y-3 border-b border-[#E2E2E6] dark:border-[#262626] pb-8">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#CF432E] dark:text-[#F4B49C]">
          AQILI Legal &amp; Trust Center · Effective December 2026
        </p>
        <h1 className="text-[34px] md:text-[42px] font-extrabold tracking-[-0.03em] leading-[1.08]">
          {titles[kind]}
        </h1>
        {policySections && (
          <div className="flex flex-wrap gap-2 pt-3">
            {([
              { k: 'terms', label: 'Terms & Conditions', path: '/terms' },
              { k: 'privacy', label: 'Privacy Policy', path: '/privacy' },
              { k: 'data-policy', label: 'Data Policy', path: '/data-policy' },
              { k: 'copyright', label: 'Copyright & No-AI Policy', path: '/copyright' },
            ] as const).map((tab) => (
              <button
                key={tab.k}
                type="button"
                onClick={() => navigate(tab.path)}
                className={`px-3.5 h-8 rounded-full text-[12px] font-bold cursor-pointer ${
                  kind === tab.k
                    ? 'bg-[#141414] text-[#FFFFFF] dark:bg-[#F4B49C] dark:text-[#000000]'
                    : 'bg-[#FFFFFF] dark:bg-[#0A0A0A] border border-[#E2E2E6] dark:border-[#262626] text-[#52525B] dark:text-[#E5E5E5]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {kind === 'about' && (
        <div className="space-y-4 font-serif-read text-[16px] leading-[1.75] text-[#3F3F46] dark:text-[#E5E5E5]">
          <p>
            AQILI is a digital publishing and listening ecosystem built for independent human authors, publishers, and curious readers. We unite reflowable ebooks, studio audiobooks, community writer awards, and transparent creator economics under one editorial roof.
          </p>
          <p>
            Authors retain ownership of their intellectual property, control their own KES and USD pricing, launch time-bound promotions, verify their accounts for monetization, and monitor aggregated readership metrics without compromising reader privacy.
          </p>
        </div>
      )}

      {policySections && (
        <div className="space-y-6">
          {policySections.map((sec) => (
            <section
              key={sec.id}
              id={sec.id}
              className="rounded-[24px] bg-[#FFFFFF] dark:bg-[#0A0A0A] border border-[#E2E2E6] dark:border-[#262626] p-6 md:p-7 space-y-3 card-depth-shadow"
            >
              <h2 className="text-[19px] font-extrabold text-[#141414] dark:text-[#F4B49C]">
                {sec.heading}
              </h2>
              {sec.paragraphs.map((p, idx) => (
                <p
                  key={idx}
                  className="text-[14.5px] leading-[1.72] text-[#4A4A52] dark:text-[#E5E5E5]"
                >
                  {p}
                </p>
              ))}
              {sec.bullets && (
                <ul className="list-disc pl-5 space-y-2 text-[14px] leading-relaxed text-[#4A4A52] dark:text-[#E5E5E5]">
                  {sec.bullets.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      )}

      {kind === 'copyright' && (
        <div className="space-y-5 pt-4">
          <div className="flex items-center gap-2 text-[20px] font-extrabold">
            <ShieldAlert className="h-5 w-5 text-[#CF432E] dark:text-[#F4B49C]" />
            <h2>Submit a Copyright Claim or Suspected-AI Report</h2>
          </div>
          {sent ? (
            <div className="p-6 rounded-[24px] card-tint-mint">
              <p className="text-[15px] font-bold">Report logged for immediate moderation review.</p>
              <p className="text-[13px] text-[#52525B] dark:text-[#E5E5E5] mt-1">
                Our rights &amp; authenticity team will investigate and reply to {userEmail}.
              </p>
            </div>
          ) : (
            <form
              onSubmit={submitCopyrightReport}
              className="space-y-4 bg-[#FFFFFF] dark:bg-[#0A0A0A] border border-[#E2E2E6] dark:border-[#262626] rounded-[24px] p-6 md:p-8 card-depth-shadow"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-semibold mb-1.5">Your Full Name</label>
                  <input
                    type="text"
                    required
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#F6F6F8] dark:bg-[#000000] border border-[#E2E2E6] dark:border-[#262626] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1.5">Your Email</label>
                  <input
                    type="email"
                    required
                    value={userEmail}
                    onChange={(e) => setUserEmail(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#F6F6F8] dark:bg-[#000000] border border-[#E2E2E6] dark:border-[#262626] text-[13px]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-semibold mb-1.5">Concern Type</label>
                  <AqiliSelect
                    value={concernType}
                    onChange={(v) => setConcernType(v as 'copyright' | 'ai_generated')}
                    options={[
                      { value: 'copyright', label: 'Copyright / Plagiarism Takedown' },
                      { value: 'ai_generated', label: 'Suspected AI-Generated Book or Audio' },
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1.5">Affected Title</label>
                  <input
                    type="text"
                    required
                    list="aqili-catalog-titles"
                    value={targetTitle}
                    onChange={(e) => setTargetTitle(e.target.value)}
                    placeholder="Enter book or audiobook title"
                    className="w-full h-10 px-3 rounded-xl bg-[#F6F6F8] dark:bg-[#000000] border border-[#E2E2E6] dark:border-[#262626] text-[13px]"
                  />
                  <datalist id="aqili-catalog-titles">
                    {publications.map((p) => (
                      <option key={p.id} value={p.title} />
                    ))}
                  </datalist>
                </div>
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1.5">Evidence &amp; Details</label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Include links, ownership evidence, timestamps, or excerpts indicating infringement or synthetic AI generation..."
                  className="w-full p-3 rounded-xl bg-[#F6F6F8] dark:bg-[#000000] border border-[#E2E2E6] dark:border-[#262626] text-[13px]"
                />
              </div>
              <button
                type="submit"
                className="h-11 px-6 rounded-full bg-[#CF432E] dark:bg-[#F4B49C] text-[#FFFFFF] dark:text-[#000000] text-[13px] font-bold cursor-pointer"
              >
                File Formal Report
              </button>
            </form>
          )}
        </div>
      )}

      {kind === 'help' && (
        <div className="space-y-6">
          <p className="text-[15px] leading-relaxed text-[#52525B] dark:text-[#E5E5E5]">
            Need help with a purchase, payout, ebook format, or audiobook upload? Send a ticket directly to the AQILI support team or email <strong>lteaqili@gmail.com</strong>.
          </p>
          {sent ? (
            <div className="p-6 rounded-[24px] card-tint-mint">
              <p className="text-[15px] font-semibold">Thank you — your ticket has been logged.</p>
              <p className="text-[13px] text-[#6E6E74] dark:text-[#B5B5B5] mt-1">
                Our editorial operations team will respond to {userEmail}.
              </p>
            </div>
          ) : (
            <form
              onSubmit={submitTicket}
              className="space-y-4 bg-[#FFFFFF] dark:bg-[#0A0A0A] border border-[#E2E2E6] dark:border-[#262626] rounded-[24px] p-6 md:p-8 card-depth-shadow"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-semibold mb-1.5">Your Email</label>
                  <input
                    type="email"
                    required
                    value={userEmail}
                    onChange={(e) => setUserEmail(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#F6F6F8] dark:bg-[#000000] border border-[#E2E2E6] dark:border-[#262626] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1.5">Topic</label>
                  <AqiliSelect
                    value={topic}
                    onChange={setTopic}
                    options={[
                      { value: 'Reader Support', label: 'Reader Support' },
                      { value: 'Writer Publishing', label: 'Writer Publishing' },
                      { value: 'Monetization & Verification', label: 'Monetization & Verification' },
                      { value: 'Payment & Payouts', label: 'Payment & Payouts' },
                      { value: 'Advertising Inquiry', label: 'Advertising Inquiry' },
                    ]}
                  />
                </div>
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1.5">Subject</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#F6F6F8] dark:bg-[#000000] border border-[#E2E2E6] dark:border-[#262626] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1.5">Details</label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full p-3 rounded-xl bg-[#F6F6F8] dark:bg-[#000000] border border-[#E2E2E6] dark:border-[#262626] text-[13px]"
                />
              </div>
              <button
                type="submit"
                className="h-11 px-6 rounded-full bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#000000] text-[13px] font-bold cursor-pointer"
              >
                Submit Request
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
