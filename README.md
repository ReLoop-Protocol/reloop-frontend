# ReLoop

ReLoop is a digital product passport frontend built on Stellar and Soroban. It reads product records from a Soroban contract and lets authorized Testnet wallets register products, transfer ownership, record repairs, and extend warranties.

Live app: [frontend-reloop.vercel.app](https://frontend-reloop.vercel.app/)

This repository is licensed under [Apache-2.0](LICENSE). The Soroban contract and its community files are in [reloop-stellar](https://github.com/ReLoop-Protocol/reloop-stellar).

This deployment is configured for Stellar Testnet evaluation. It is not a Mainnet production service.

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

## Contributing and support

- Read [CONTRIBUTING.md](https://github.com/ReLoop-Protocol/reloop-stellar/blob/main/CONTRIBUTING.md) before opening a pull request.
- Follow the [Code of Conduct](https://github.com/ReLoop-Protocol/reloop-stellar/blob/main/CODE_OF_CONDUCT.md).
- Report security issues privately as described in the [security policy](https://github.com/ReLoop-Protocol/reloop-stellar/blob/main/SECURITY.md).
- Open frontend bugs and feature requests in the [frontend issue tracker](https://github.com/ReLoop-Protocol/reloop-frontend/issues).
- Contract issues belong in the [contract issue tracker](https://github.com/ReLoop-Protocol/reloop-stellar/issues).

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
