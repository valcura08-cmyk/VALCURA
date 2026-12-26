'use client';

import React, { useEffect, useRef } from 'react';

interface Props {
  buttonId?: string;
}

export default function RazorpayPaymentButton({
  buttonId = 'pl_UGmBLnT5HXFufw',
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const formEl = formRef.current;
    if (!formEl) return;

    formEl.innerHTML = '';
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/payment-button.js';
    script.setAttribute('data-payment_button_id', buttonId);
    script.async = true;
    formEl.appendChild(script);

    return () => {
      formEl.innerHTML = '';
    };
  }, [buttonId]);

  return (
    <form
      ref={formRef}
      className="flex justify-center items-center min-h-[44px] w-full"
    />
  );
}
