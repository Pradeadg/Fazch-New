import React from 'react';
import { Clock, ShieldCheck, Truck } from 'lucide-react';

export function FazchLogo({ className = '', name = 'FAZCH' }: { className?: string; name?: string }) {
  return (
    <span
      className={`inline-flex items-center font-display font-semibold tracking-[0.26em] text-[#1F1F1F] select-none ${className}`}
      aria-label={name}
    >
      {name}
    </span>
  );
}

export function TrustBand() {
  const pillars = [
    {
      icon: Truck,
      title: 'Check Ekspedisi',
      desc: 'Cek estimasi ongkir dan pelacakan barang secara transparan hingga tiba sesuai alamat tujuan.',
    },
    {
      icon: ShieldCheck,
      title: 'Amanah',
      desc: 'Kami memastikan setiap jahitan diperiksa sebelum dikemas dan produk tiba sesuai spesifikasi asli.',
    },
    {
      icon: Clock,
      title: 'Dikirim dalam 24 Jam',
      desc: 'Pesanan terverifikasi sebelum pukul 15.00 WIB segera diproses dan dikirim di hari kerja yang sama.',
    },
  ];

  return (
    <section aria-labelledby="heading-trust" className="bg-[#1F1F1F] text-[#FAFAFA]">
      <div className="max-w-6xl mx-auto px-4 md:px-8 lg:px-12 py-14 md:py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2
            id="heading-trust"
            className="font-display text-2xl sm:text-3xl md:text-[32px] md:leading-[40px] font-semibold text-white text-balance"
          >
            Kami Membangun Produk Yang Terpercaya
          </h2>
          <p className="text-sm text-white/75 mt-2.5 leading-relaxed">
            Bisnis yang tumbuh dimulai dengan kepercayaan. Kami berkomitmen menjadi mitra busana muslim yang bisa kamu andalkan.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-10">
          {pillars.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-start gap-4">
                <div className="h-12 w-12 rounded-full bg-white text-[#1F1F1F] flex items-center justify-center shrink-0">
                  <Icon className="h-5 w-5 stroke-[1.75]" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-display text-base font-semibold text-white">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-white/75 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
