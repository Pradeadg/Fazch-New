import React from 'react';
import { useRouter } from '../context/RouterContext';
import { OrderTrackingPanel } from '../components/shop/OrderTrackingPanel';

export function TrackOrderPage() {
  const { searchParams } = useRouter();
  const initialOrderNo = searchParams.get('orderNo') || '';
  const initialPhone = searchParams.get('phone') || '';

  return (
    <div className="max-w-4xl mx-auto px-4 md:px-8 py-10 md:py-14">
      <OrderTrackingPanel initialOrderNo={initialOrderNo} initialPhone={initialPhone} />
    </div>
  );
}
