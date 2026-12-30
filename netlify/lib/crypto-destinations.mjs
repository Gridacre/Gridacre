import { validateDestination } from './crypto-addresses.mjs';
export { validateDestination, validateWithdrawalDestination } from './crypto-addresses.mjs';

export const cryptoDestinations = Object.freeze([
  Object.freeze({ id: 'btc', decimals: 8, asset: 'BTC', name: 'Bitcoin', network: 'Bitcoin Mainnet', address: 'bc1qc9atczdkenjpcqvvcdqnnvwf7t8f7gn5q635jw' }),
  Object.freeze({ id: 'usdt', decimals: 6, asset: 'USDT', name: 'Tether', network: 'Tron (TRC-20)', address: 'TXy2xewhDeEt13RbwaxyiQS6RwB1wdg6Gf', contract: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t' }),
  Object.freeze({ id: 'usdc', decimals: 6, asset: 'USDC', name: 'USD Coin', network: 'Base', address: '0x94504F4B34CDADf88955da22576625E0F1F50a15', contract: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913' })
]);

export function depositAmountPattern(decimals) {
  return `(?=.*[1-9])(?:0|[1-9][0-9]{0,11})(?:\\.[0-9]{1,${decimals}})?`;
}

for (const destination of cryptoDestinations) {
  if (!validateDestination(destination.id, destination.address) ||
      (destination.contract && !validateDestination(destination.id, destination.contract))) {
    throw new Error('Invalid crypto configuration for ' + destination.id);
  }
}
