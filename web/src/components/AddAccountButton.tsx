import { useCallback, useEffect, useState } from 'react';
import { usePlaidLink } from 'react-plaid-link';
import { useExchangePublicToken, useLinkToken } from '../api/hooks';

export function AddAccountButton() {
  const [linkToken, setLinkToken] = useState<string | null>(null);
  const linkTokenMutation = useLinkToken();
  const exchange = useExchangePublicToken();

  const onSuccess = useCallback(
    (publicToken: string, metadata: { institution?: { institution_id: string; name: string } | null }) => {
      exchange.mutate({
        publicToken,
        institutionId: metadata.institution?.institution_id,
        institutionName: metadata.institution?.name,
      });
      setLinkToken(null);
    },
    [exchange],
  );

  const { open, ready } = usePlaidLink({
    token: linkToken ?? '',
    onSuccess,
    onExit: () => setLinkToken(null),
  });

  useEffect(() => {
    if (linkToken && ready) open();
  }, [linkToken, ready, open]);

  const start = async () => {
    const res = await linkTokenMutation.mutateAsync();
    setLinkToken(res.linkToken);
  };

  return (
    <button
      onClick={start}
      disabled={linkTokenMutation.isPending || exchange.isPending}
      className="rounded-md bg-blue-600 px-4 py-2 text-white font-medium hover:bg-blue-700 disabled:opacity-50"
    >
      {exchange.isPending ? 'Connecting…' : '+ Add Account'}
    </button>
  );
}
