import React, { useState } from 'react';
import PublicNavbar from '../components/landing/PublicNavbar';
import PublicFooter from '../components/landing/PublicFooter';
import { Mail, MapPin, Send, Check } from 'lucide-react';
import { Card, Input, Button } from '../components/ui/ds';

const Contact = () => {
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 3000);
  };

  return (
    <div className="min-h-[100dvh] bg-canvas text-ink transition-colors duration-200">
      <PublicNavbar />

      <main className="pt-32 pb-24 px-5 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-14">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent mb-3">
              Contact
            </p>
            <h1 className="text-[42px] md:text-[56px] font-bold tracking-[-0.03em] leading-[1.05] mb-4">
              Get in touch.
            </h1>
            <p className="text-[16px] text-ink-secondary max-w-xl mx-auto">
              Questions, feedback, or feature requests? We reply within 24 hours.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <Card padding="lg" className="lg:col-span-3">
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input id="contact-name" label="Name" required placeholder="Your name" />
                  <Input id="contact-email" label="Email" type="email" required placeholder="you@example.com" />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="contact-message" className="block text-[12px] font-medium text-ink-secondary">
                    Message
                  </label>
                  <textarea
                    id="contact-message"
                    rows={5}
                    required
                    placeholder="How can we help?"
                    className="w-full px-3.5 py-2.5 rounded-[10px] bg-surface border border-line text-[14px] text-ink placeholder:text-ink-muted outline-none resize-none focus:border-accent focus:ring-2 focus:ring-accent/15 transition-all"
                  />
                </div>

                <Button
                  type="submit"
                  leftIcon={submitted ? Check : Send}
                  className={`w-full ${submitted ? '!bg-positive' : ''}`}
                >
                  {submitted ? 'Message Sent' : 'Send Message'}
                </Button>
              </form>
            </Card>

            <div className="lg:col-span-2 space-y-4">
              <Card padding="md" className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[13.5px] font-semibold text-ink">Email us</p>
                    <p className="text-[12px] text-ink-muted">We reply within 24 hours</p>
                  </div>
                </div>
                <a href="mailto:support@lifeos.app" className="block text-[13.5px] text-accent font-medium hover:underline">
                  support@lifeos.app
                </a>
              </Card>

              <Card padding="md" className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-positive-soft text-positive flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[13.5px] font-semibold text-ink">Location</p>
                    <p className="text-[12px] text-ink-muted">Where we are based</p>
                  </div>
                </div>
                <p className="text-[13.5px] text-ink-secondary font-medium">Surat, Gujarat, India</p>
              </Card>

              <Card variant="subtle" padding="md">
                <p className="text-[13px] text-ink-secondary leading-relaxed">
                  Whether you need help setting up your LifeOS workspace, importing data, or suggesting a new workflow — we are always happy to chat.
                </p>
              </Card>
            </div>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
};

export default Contact;
