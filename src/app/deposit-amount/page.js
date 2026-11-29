'use client';
import React, { Suspense } from 'react';
import DepositAmountComponent from './DepositAmountComponent';
import { DepositAmountSkeleton } from '../components/Skeletons';

export default function DepositAmount() {
  return (
    <Suspense fallback={<DepositAmountSkeleton />}>
      <DepositAmountComponent />
    </Suspense>
  );
}
