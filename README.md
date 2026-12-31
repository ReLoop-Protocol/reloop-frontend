# ReLoop

ReLoop is a digital product passport frontend built on Stellar and Soroban. It reads product records from a Soroban contract and lets authorized Testnet wallets register products, transfer ownership, record repairs, and extend warranties.

## Features

- Look up product passports and read ownership, warranty, and repair history from Stellar Testnet.
- Register a product with an initial owner and warranty expiry using an authorized issuer wallet.
- Transfer a product using the current owner's wallet.
- Append repair records using an authorized technician wallet.
- Extend a warranty using the product's original issuer wallet.
- Review transaction status and open confirmed transactions in Stellar Expert.

## Requirements

- Node.js and npm.
- The Varial wallet browser extension with the required Stellar Testnet account.
- The relevant account must be authorized by the deployed contract for the action being performed.

## Run locally

Install dependencies:

```bash
npm ci
```

Start the Vite development server:

```bash
npm run dev
```

Create a production build:

```bash
npm run build
```

Run Oxlint:

```bash
npm run lint
```

The app uses Stellar Testnet and the deployed contract configured in `src/App.tsx`. Product reads are live, and write operations require Varial wallet approval.

## On-chain data and privacy

Product details, repair summaries, owner addresses, and warranty expiry dates are public on-chain. Serial and parts references are submitted as SHA-256 hashes. Hashes of short or predictable values can be guessed, so do not enter confidential information.

## Project structure

- `src/App.tsx` contains the app interface, Soroban reads, and wallet transaction flows.
- `src/App.css` contains the app styles.
- `src/main.tsx` starts the React application.

## Network

- Network: Stellar Testnet
- Soroban contract: `CBAJKUFINXCFRMAOLGA73SU3RTJCVEWLLWS4YYYXGMSM2NKCIVAIVZWA`
- Explorer: [Stellar Expert contract page](https://stellar.expert/explorer/testnet/contract/CBAJKUFINXCFRMAOLGA73SU3RTJCVEWLLWS4YYYXGMSM2NKCIVAIVZWA)
