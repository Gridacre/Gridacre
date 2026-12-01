import { createHash } from 'node:crypto';
import { bech32, base58check } from '@scure/base';
import { keccak_256 } from '@noble/hashes/sha3.js';

export const cryptoDestinations = Object.freeze([
  Object.freeze({ id: 'btc', decimals: 8, asset: 'BTC', name: 'Bitcoin', network: 'Bitcoin Mainnet', address: 'bc1qe7jkhslkvqmaqzze6p7yk6kw6wr0arug2c6a2k' }),
  Object.freeze({ id: 'usdt', decimals: 6, asset: 'USDT', name: 'Tether', network: 'Tron (TRC-20)', address: 'TYrCW5bS1UxM1NeUVSuS8kXuytBC53zMEB', contract: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t' }),
  Object.freeze({ id: 'usdc', decimals: 6, asset: 'USDC', name: 'USD Coin', network: 'Base', address: '0xa8ad9a2bF3c9341bAC1c7CEb63a26cd29F401811', contract: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913' })
]);

export function depositAmountPattern(decimals) {
  return `(?=.*[1-9])(?:0|[1-9][0-9]{0,11})(?:\\.[0-9]{1,${decimals}})?`;
}

const tron = base58check(bytes => createHash('sha256').update(bytes).digest());

export function validateDestination(id, address) {
  try {
    if (id === 'btc') {
      const { prefix, words } = bech32.decode(address);
      return prefix === 'bc' && words[0] === 0 && [20,32].includes(bech32.fromWords(words.slice(1)).length);
    }
    if (id === 'usdt') {
      const bytes = tron.decode(address);
      return bytes.length === 21 && bytes[0] === 0x41;
    }
    if (id === 'usdc' && /^0x[a-f\d]{40}$/i.test(address)) {
      const body = address.slice(2).toLowerCase();
      const hash = Buffer.from(keccak_256(new TextEncoder().encode(body))).toString('hex');
      return address === '0x' + [...body].map((char,i) => parseInt(hash[i],16) >= 8 ? char.toUpperCase() : char).join('');
    }
  } catch {
    return false;
  }
  return false;
}

for (const destination of cryptoDestinations) {
  if (!validateDestination(destination.id, destination.address) ||
      (destination.contract && !validateDestination(destination.id, destination.contract))) {
    throw new Error('Invalid crypto configuration for ' + destination.id);
  }
}
