import React from 'react';
import PublicNavbar from '../components/landing/PublicNavbar';
import MobileOnboarding from '../components/landing/MobileOnboarding';
import HeroSection from '../components/landing/HeroSection';
import SocialProof from '../components/landing/SocialProof';
import FeaturesGrid from '../components/landing/FeaturesGrid';
import HowItWorks from '../components/landing/HowItWorks';
import GamificationShowcase from '../components/landing/GamificationShowcase';
import FinalCTA from '../components/landing/FinalCTA';
import PublicFooter from '../components/landing/PublicFooter';

const Home = () => (
  <>
    {/* Flagship Flutter Mobile Onboarding (< 768px) */}
    <MobileOnboarding />

    {/* Existing Desktop & Tablet Marketing Landing (md+ — untouched) */}
    <div className="hidden md:block min-h-[100dvh] bg-canvas text-ink overflow-x-hidden selection:bg-accent-soft selection:text-accent transition-colors duration-200">
      <PublicNavbar />
      <main>
        <HeroSection />
        <SocialProof />
        <FeaturesGrid />
        <HowItWorks />
        <GamificationShowcase />
        <FinalCTA />
      </main>
      <PublicFooter />
    </div>
  </>
);

export default Home;
