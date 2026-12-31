import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useSafeBack } from '../lib/backHandler';

const Terms = () => {
  const safeBack = useSafeBack('/profile');

  return (
    <div className="bg-bg-main min-h-screen">
      <div
        className="sticky top-0 z-50 bg-bg-glass backdrop-blur-3xl border-b border-border-glass py-4 px-5 shadow-soft flex items-center gap-4"
        style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
      >
        <button
          type="button"
          onClick={safeBack}
          aria-label="Go back"
          className="bg-bg-card p-3 rounded-2xl shadow-soft border border-border-subtle active:scale-95 transition-all text-text-primary"
        >
          <ArrowLeft size={20} />
        </button>
        <div>
          <h1 className="text-xl font-black text-text-primary tracking-tighter">Terms & Conditions</h1>
          <p className="text-[10px] font-bold text-text-muted uppercase tracking-widest">Effective Date: May 2026</p>
        </div>
      </div>

      <div className="max-w-3xl mx-auto p-6 lg:py-10 space-y-8">
        
        <section className="bg-bg-card border border-border-subtle rounded-[2.5rem] p-8 shadow-soft">
          <h2 className="text-sm font-black uppercase tracking-[0.2em] mb-4 text-primary">1. Agreement to Terms</h2>
          <p className="text-sm text-text-secondary leading-relaxed mb-4">
            By accessing or using the ZYPTO mobile application, website, or any other related services (collectively, the "Platform"), you agree to be bound by these Terms and Conditions. If you do not agree with any part of these terms, please do not use our services.
          </p>
        </section>

        <section className="bg-bg-card border border-border-subtle rounded-[2.5rem] p-8 shadow-soft">
          <h2 className="text-sm font-black uppercase tracking-[0.2em] mb-4 text-primary">2. User Accounts</h2>
          <ul className="list-disc pl-5 text-sm text-text-secondary leading-relaxed space-y-2">
            <li>You must register an account to place orders.</li>
            <li>You are responsible for safeguarding your account details.</li>
            <li>You agree to provide accurate, complete, and updated information.</li>
          </ul>
        </section>

        <section className="bg-bg-card border border-border-subtle rounded-[2.5rem] p-8 shadow-soft">
          <h2 className="text-sm font-black uppercase tracking-[0.2em] mb-4 text-primary">3. Zypto Pro Subscriptions</h2>
          <p className="text-sm text-text-secondary leading-relaxed mb-4">
            Zypto Pro entails specific benefits such as free delivery and exclusive discounts. Subscription fees are charged at standard rates (e.g., ₹49/month). Fees are non-refundable unless legally required. Subscriptions automatically renew unless cancelled prior to the billing date.
          </p>
        </section>

        <section className="bg-bg-card border border-border-subtle rounded-[2.5rem] p-8 shadow-soft">
          <h2 className="text-sm font-black uppercase tracking-[0.2em] mb-4 text-primary">4. Payments & Billing</h2>
          <p className="text-sm text-text-secondary leading-relaxed mb-4">
            We currently accept Cash on Delivery (COD). Online payments (UPI, cards, and wallets) are coming soon. Prices are dynamic and may include surge fees, packaging fees, platform fees, rain fees, and delivery fees based on current demand.
          </p>
        </section>
        
        <section className="bg-bg-card border border-border-subtle rounded-[2.5rem] p-8 shadow-soft">
          <h2 className="text-sm font-black uppercase tracking-[0.2em] mb-4 text-primary">5. Limits & Restrictions</h2>
          <p className="text-sm text-text-secondary leading-relaxed mb-4">
            A minimum order amount (e.g., ₹99) may apply. Delivery is subject to driver availability, traffic, and weather conditions.
          </p>
        </section>

      </div>
    </div>
  );
};

export default Terms;
