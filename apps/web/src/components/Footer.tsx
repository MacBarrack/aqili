import React, { useState } from 'react';
import { Send } from 'lucide-react';
import { useAqili } from '../context/AqiliContext.tsx';
import { apiFetch } from '../lib/api.ts';

export function Footer() {
  const { navigate, toast } = useAqili();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      await apiFetch('/newsletter', { method: 'POST', body: JSON.stringify({ email }) });
      setEmail('');
      toast('Subscribed to AQILI editorial dispatches', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to subscribe', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="border-t border-[#E2E2E6] dark:border-[#262626] bg-[#F2F2F4] dark:bg-[#000000] mt-20">
      <div className="mx-auto max-w-[1440px] px-6 md:px-12 pt-14 pb-10">
        {/* Top Row matching supplied reference layout */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-10 pb-12">
          <div>
            <p className="text-[20px] md:text-[22px] font-extrabold leading-[1.18] tracking-[-0.02em] text-[#141414] dark:text-[#F5F3F0]">
              Illuminate
              <br />
              Your Mind.
              <br />
              <span className="text-[#CF432E] dark:text-[#F4B49C]">Read. Hear. Live.</span>
            </p>
          </div>

          <div className="w-full max-w-[340px]">
            <label htmlFor="aqili-newsletter" className="block text-[13px] font-bold text-[#141414] dark:text-[#F5F3F0] mb-2.5">
              Newsletter
            </label>
            <form onSubmit={handleSubscribe} className="flex items-stretch">
              <input
                id="aqili-newsletter"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email"
                className="flex-1 h-11 px-4 bg-[#E6E6EA] dark:bg-[#1E1E22] text-[13px] text-[#141414] dark:text-white placeholder:text-[#78787F] focus:outline-none focus:ring-1 focus:ring-[#CF432E] dark:focus:ring-[#F4B49C]"
              />
              <button
                type="submit"
                disabled={submitting}
                aria-label="Subscribe to newsletter"
                className="h-11 w-11 shrink-0 bg-[#CF432E] hover:bg-[#B73825] dark:bg-[#F4B49C] dark:hover:bg-[#F7C5B2] text-white dark:text-[#111111] flex items-center justify-center transition-colors disabled:opacity-60 cursor-pointer"
              >
                <Send className="h-4 w-4" strokeWidth={2} />
              </button>
            </form>
          </div>
        </div>

        {/* Bottom Legal & Site Navigation Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-6 border-t border-[#E2E2E6] dark:border-[#242428] text-[12px] text-[#626268] dark:text-[#96928C]">
          <div>© 2026 AQILI Publishing Ecosystem. All rights reserved.</div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
            <button type="button" onClick={() => navigate('/awards')} className="hover:text-[#141414] dark:hover:text-[#F4B49C] transition-colors cursor-pointer">Awards</button>
            <button type="button" onClick={() => navigate('/advertise')} className="hover:text-[#141414] dark:hover:text-[#F4B49C] transition-colors cursor-pointer">Advertise</button>
            <button type="button" onClick={() => navigate('/about')} className="hover:text-[#141414] dark:hover:text-[#F4B49C] transition-colors cursor-pointer">About</button>
            <button type="button" onClick={() => navigate('/help')} className="hover:text-[#141414] dark:hover:text-[#F4B49C] transition-colors cursor-pointer">Help</button>
            <button type="button" onClick={() => navigate('/terms')} className="hover:text-[#141414] dark:hover:text-[#F4B49C] transition-colors cursor-pointer">Terms</button>
            <button type="button" onClick={() => navigate('/privacy')} className="hover:text-[#141414] dark:hover:text-[#F4B49C] transition-colors cursor-pointer">Privacy</button>
            <button type="button" onClick={() => navigate('/data-policy')} className="hover:text-[#141414] dark:hover:text-[#F4B49C] transition-colors cursor-pointer">Data Policy</button>
            <button type="button" onClick={() => navigate('/copyright')} className="hover:text-[#141414] dark:hover:text-[#F4B49C] transition-colors cursor-pointer">Copyright</button>
            <button type="button" onClick={() => navigate('/mobile')} className="hover:text-[#141414] dark:hover:text-[#F4B49C] transition-colors cursor-pointer">Mobile Apps</button>
          </div>
        </div>
      </div>
    </footer>
  );
}
