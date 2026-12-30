import { depositAmountPattern } from './crypto-destinations.mjs';

export async function submitCryptoDeposit(request, client, destination) {
  if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) {
    return { status: 415, message: 'Use the deposit form.' };
  }
  const input = await request.text();
  if (input.length > 400) return { status: 413, message: 'Deposit request is too large.' };
  const form = new URLSearchParams(input);
  const amount = form.get('amount')?.trim() ?? '';
  const txid = form.get('txid')?.trim() ?? '';
  const selected = form.get('asset');
  if (selected !== null && selected !== destination?.id) {
    return { status: 400, message: 'Load the selected network before submitting your deposit.', amount, txid };
  }
  const normalizedTxid = txid.replace(/^0x/i, '').toLowerCase();
  if (!destination || !/^[a-f0-9]{64}$/.test(normalizedTxid)) {
    return { status: 400, message: 'Enter a valid transaction ID for the selected asset.', amount, txid };
  }
  if (!new RegExp('^' + depositAmountPattern(destination.decimals) + '$').test(amount)) {
    return { status: 400, message: 'Enter a positive amount in ' + destination.asset + ', with up to ' + destination.decimals + ' decimal places.', amount, txid };
  }
  const { error } = await client.rpc('gridacre_submit_crypto_deposit', {
    p_asset: destination.id, p_txid: normalizedTxid, p_amount: amount
  });
  if (!error) return { status: 200, submitted: normalizedTxid };
  if (error.code !== '22023') throw error;
  return { status: 400, message: 'You have too many pending deposits. Wait for review before submitting more.', amount, txid };
}
