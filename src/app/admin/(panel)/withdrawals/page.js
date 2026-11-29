import RequestQueue from '../../components/RequestQueue';

// USDT sent back out to a crypto wallet
export default function WithdrawalsPage() {
  return <RequestQueue queue="WITHDRAW" />;
}
