import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Mail, MapPin, Github, Linkedin, Instagram, ArrowRight, Check } from 'lucide-react';

const PublicFooter = () => {
  const currentYear = new Date().getFullYear();
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e) => {
    e.preventDefault();
    if (email.trim()) {
      setSubscribed(true);
      setEmail('');
      setTimeout(() => setSubscribed(false), 3000);
    }
  };

  const columns = [
    {
      title: 'Product',
      links: [
        { name: 'Features', to: '/#features' },
        { name: 'Pricing', to: '/pricing' },
      ],
    },
    {
      title: 'Company',
      links: [
        { name: 'About', to: '/about' },
        { name: 'Contact', to: '/contact' },
      ],
    },
    {
      title: 'Legal',
      links: [
        { name: 'Privacy Policy', to: '/privacy' },
        { name: 'Terms of Service', to: '/terms' },
      ],
    },
  ];

  const socials = [
    { icon: Github, href: 'https://github.com', label: 'Visit our GitHub' },
    { icon: Linkedin, href: 'https://linkedin.com', label: 'Connect on LinkedIn' },
    { icon: Instagram, href: 'https://instagram.com', label: 'Follow on Instagram' },
  ];

  return (
    <footer className="bg-[#0E121B] text-[#F3F5FA] border-t border-[#263147]">
      {/* Newsletter Row */}
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 py-12 border-b border-[#263147]">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="max-w-md">
            <h3 className="text-[20px] font-bold tracking-tight text-white mb-1.5">Stay updated</h3>
            <p className="text-[13.5px] text-[#9CA3B8] leading-relaxed">
              Release notes, workflow tips, and product updates. Zero spam.
            </p>
          </div>
          <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row w-full md:w-auto gap-2.5">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              aria-label="Email address"
              required
              className="flex-1 md:w-72 h-11 px-4 bg-[#161C29] border border-[#263147] rounded-xl text-[13.5px] text-white placeholder:text-[#6B728A] outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 transition-all"
            />
            <button
              type="submit"
              className="h-11 px-5 bg-[#2563EB] hover:bg-[#3B82F6] text-white font-semibold text-[13.5px] rounded-xl transition-colors whitespace-nowrap inline-flex items-center gap-1.5"
            >
              {subscribed ? (
                <><Check className="w-4 h-4" /> Subscribed</>
              ) : (
                <>Subscribe <ArrowRight className="w-4 h-4" /></>
              )}
            </button>
          </form>
        </div>
      </div>

      {/* Main Grid */}
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-10 mb-14">
          <div className="col-span-2 md:col-span-1 space-y-4">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <img src="/logo-white.webp" alt="LifeOS" className="w-8 h-8 object-contain" />
              <span className="text-[17px] font-bold tracking-[-0.02em] text-white">LifeOS</span>
            </Link>
            <p className="text-[13px] text-[#9CA3B8] leading-relaxed max-w-xs">
              Your all-in-one personal and business command center for finance, khata, habits, routines, and investments.
            </p>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <h4 className="font-semibold text-white mb-4 text-[11.5px] uppercase tracking-wider">
                {col.title}
              </h4>
              <ul className="space-y-2.5">
                {col.links.map((item) => (
                  <li key={item.name}>
                    <Link
                      to={item.to}
                      className="text-[13.5px] text-[#9CA3B8] hover:text-white transition-colors"
                    >
                      {item.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Contact & Status Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 py-6 border-y border-[#263147]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#161C29] border border-[#263147] flex items-center justify-center shrink-0">
              <Mail className="w-4 h-4 text-[#3B82F6]" />
            </div>
            <div>
              <p className="text-[10px] text-[#6B728A] uppercase font-semibold tracking-wider">Email</p>
              <a href="mailto:support@lifeos.app" className="text-[13px] font-medium text-white hover:text-[#3B82F6] transition-colors">
                support@lifeos.app
              </a>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#161C29] border border-[#263147] flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4 text-[#2DD4BF]" />
            </div>
            <div>
              <p className="text-[10px] text-[#6B728A] uppercase font-semibold tracking-wider">Location</p>
              <p className="text-[13px] font-medium text-white">Surat, India</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#161C29] border border-[#263147] flex items-center justify-center shrink-0">
              <span className="relative flex h-2.5 w-2.5">
                <span className="motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-[#2DD4BF]/70" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#2DD4BF]" />
              </span>
            </div>
            <div>
              <p className="text-[10px] text-[#6B728A] uppercase font-semibold tracking-wider">Status</p>
              <p className="text-[13px] font-medium text-[#2DD4BF]">All Systems Online</p>
            </div>
          </div>
        </div>

        {/* Bottom Row */}
        <div className="pt-8 flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="flex flex-col sm:flex-row items-center gap-x-4 gap-y-1 text-[12.5px] text-[#6B728A]">
            <p>© {currentYear} LifeOS. All rights reserved.</p>
            <span className="hidden sm:block w-px h-3 bg-[#263147]" />
            <div className="inline-flex items-center gap-1">
              Made with <Heart className="w-3 h-3 text-[#FB7185] fill-[#FB7185]" /> by Manthan in Surat
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {socials.map((social) => {
              const Icon = social.icon;
              return (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-9 h-9 rounded-xl text-[#6B728A] hover:text-white hover:bg-[#161C29] inline-flex items-center justify-center transition-colors"
                  aria-label={social.label}
                >
                  <Icon className="w-4 h-4" />
                </a>
              );
            })}
          </div>
        </div>
      </div>
    </footer>
  );
};

export default PublicFooter;
