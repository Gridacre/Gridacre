import { createHash } from 'node:crypto';
import { bech32, bech32m, base58check } from '@scure/base';
import { keccak_256 } from '@noble/hashes/sha3.js';

export const cryptoDestinations = Object.freeze([
  Object.freeze({ id: 'btc', decimals: 8, asset: 'BTC', name: 'Bitcoin', network: 'Bitcoin Mainnet', address: 'bc1qc9atczdkenjpcqvvcdqnnvwf7t8f7gn5q635jw' }),
  Object.freeze({ id: 'usdt', decimals: 6, asset: 'USDT', name: 'Tether', network: 'Tron (TRC-20)', address: 'TXy2xewhDeEt13RbwaxyiQS6RwB1wdg6Gf', contract: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t' }),
  Object.freeze({ id: 'usdc', decimals: 6, asset: 'USDC', name: 'USD Coin', network: 'Base', address: '0x94504F4B34CDADf88955da22576625E0F1F50a15', contract: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913' })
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

export function validateWithdrawalDestination(id, address) {
  if (id === 'usdc' && /^0x0{40}$/.test(address)) return false;
  if (validateDestination(id, address)) return true;
  if (id === 'usdc') {
    return /^0x[0-9a-fA-F]{40}$/.test(address) &&
      (address.slice(2) === address.slice(2).toLowerCase() || address.slice(2) === address.slice(2).toUpperCase()) &&
      !/^0x0{40}$/.test(address);
  }
  if (id !== 'btc') return false;
  try {
    if (/^bc1/i.test(address)) {
      const { prefix, words } = bech32m.decode(address);
      const size = bech32m.fromWords(words.slice(1)).length;
      return prefix === 'bc' && words[0] >= 1 && words[0] <= 16 && size >= 2 && size <= 40;
    }
    const bytes = tron.decode(address);
    return bytes.length === 21 && [0, 5].includes(bytes[0]);
  } catch {
    return false;
  }
}
