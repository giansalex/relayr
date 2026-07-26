# Relayr

A browser-based IBC relayer for Cosmos chains. Relayr discovers pending ICS-20 transfer packets between chains and lets you relay them manually, signing with your own [Keplr](https://www.keplr.app/) wallet — no backend, no hosted infrastructure, no private keys leaving your browser.

## Features

- **Packet discovery** — scans IBC channels for pending (unreceived) transfer packets and reconstructs each packet from on-chain tx events, verified against its ICS-24 commitment hash before relaying.
- **Manual relaying** — broadcast `MsgRecvPacket` for pending transfers, or `MsgTimeout` to refund expired ones, directly from the browser.
- **Light-client handling** — automatically batches a `MsgUpdateClient` into the relay transaction when the destination's light client is behind.
- **Keplr signing** — every relay is signed by you; the app never holds keys.
- **No backend** — the app talks directly to public REST (LCD) and Comet RPC endpoints with per-request failover.

## Supported chains

| Chain | Chain ID |
|-------|----------|
| Cosmos Hub | `cosmoshub-4` |
| Osmosis | `osmosis-1` |
| Juno | `juno-1` |

All 6 channel directions of the 3-chain mesh are relayable. To add a chain, add entries to `src/config/chains.ts` and `src/config/channels.ts` — nothing else is chain-specific.

## Getting started

### Prerequisites

- Node.js 18+
- The [Keplr](https://www.keplr.app/) browser extension

### Run locally

```bash
npm install
npm run dev
```

Open the printed local URL, connect Keplr, pick a route, and any pending packets on that channel will appear.

### Build

```bash
npm run build    # type-check (tsc -b) and produce a production build
npm run preview  # serve the production build locally
```

### Deploy (GitHub Pages)

Pushes to `master` build the app and publish `dist/` to GitHub Pages via
`.github/workflows/deploy.yml` (it can also be run manually from the Actions tab).

One-time setup: in **Settings → Pages**, set **Source** to **GitHub Actions**.

The production build uses `/relayr/` as its base path (see `vite.config.ts`), matching
`https://<user>.github.io/relayr/`. If the repository is renamed or served from a custom
domain, update `base` accordingly.

## How it works

1. **Discover** — query packet commitments on the source chain, filter to sequences the destination hasn't received, and reconstruct the original `send_packet` data from tx events.
2. **Classify** — packets whose timeout has elapsed (measured against the destination chain's clock/height) become timeout candidates; the rest are relayable.
3. **Relay** — fetch ABCI store proofs, update the destination's light client if needed, and broadcast `MsgRecvPacket` (or `MsgTimeout` on the source chain) in a single transaction signed via Keplr.

Races with public relayers are expected: unreceived sequences are re-checked right before signing, and a packet that gets relayed out from under you is reported cleanly instead of wasting gas.

## Tech stack

- [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/) + [Vite](https://vite.dev/)
- [CosmJS](https://github.com/cosmos/cosmjs) for chain queries, proto encoding, and broadcasting
- [TanStack Query](https://tanstack.com/query) for polling, [zustand](https://github.com/pmndrs/zustand) for state

## Project structure

```
src/
├── config/      # chain and channel registry
├── lib/         # framework-free IBC domain logic (discovery, proofs, relay flows)
├── stores/      # zustand stores (wallet, history, toasts)
├── hooks/       # react-query polling and Keplr integration
└── components/  # presentational UI
```

## License

MIT
