import { bech32, bech32m, base58check } from '@scure/base';
import { sha256 } from '@noble/hashes/sha2.js';
import { keccak_256 } from '@noble/hashes/sha3.js';
import { bytesToHex } from '@noble/hashes/utils.js';

const decodeBase58Check = base58check(sha256);

export function validateDestination(id, address) {
  try {
    if (id === 'btc') {
      const { prefix, words } = bech32.decode(address);
      return prefix === 'bc' && words[0] === 0 && [20,32].includes(bech32.fromWords(words.slice(1)).length);
    }
    if (id === 'usdt') {
      const bytes = decodeBase58Check.decode(address);
      return bytes.length === 21 && bytes[0] === 0x41;
    }
    if (id === 'usdc' && /^0x[a-f\d]{40}$/i.test(address)) {
      const body = address.slice(2).toLowerCase();
      const hash = bytesToHex(keccak_256(new TextEncoder().encode(body)));
      return address === '0x' + [...body].map((char,i) => parseInt(hash[i],16) >= 8 ? char.toUpperCase() : char).join('');
    }
  } catch {
    return false;
  }
  return false;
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
    const bytes = decodeBase58Check.decode(address);
    return bytes.length === 21 && [0, 5].includes(bytes[0]);
  } catch {
    return false;
  }
}
