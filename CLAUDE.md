# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Relayr is a browser-based IBC relayer: a Vite + React 19 + TypeScript SPA that discovers pending ICS-20 transfer packets between Cosmos chains and lets the user relay them manually, signing with Keplr. There is no backend — the app talks directly to public REST (LCD) and Comet RPC endpoints, which must be CORS-enabled for browser use.

## Commands

- `npm run dev` — start the Vite dev server
- `npm run build` — type-check (`tsc -b`) and produce a production build
- `npx tsc -b` — type-check only

There is no test suite or linter configured; `tsc -b` is the correctness gate.

## Architecture

Data flows in one direction: `config` (static registry) → `lib` (framework-free IBC domain logic) → `stores`/`hooks` (state + polling) → `components` (presentational) → `App.tsx` (composition).

### `src/config/` — chain and channel registry

`chains.ts` holds `ChainConfig` for the supported chains (cosmoshub-4, osmosis-1, juno-1) including prioritized RPC/REST endpoint lists, gas price, and IBC revision number. `channels.ts` holds the 6 relayable `ChannelPair` directions of the 3-chain mesh. Supporting a new chain means adding entries to both files — nothing else is chain-specific.

### `src/lib/` — IBC domain logic (no React imports)

- `lcd.ts` — REST queries with per-request endpoint failover: packet commitments, unreceived sequences, latest block.
- `txSearch.ts` — reconstructs the original `send_packet` (data, timeouts, send height/time) from tx events on the source chain.
- `packets.ts` — the discovery pipeline: source commitments → destination unreceived filter → tx-event reconstruction (capped, concurrency-limited). Each reconstructed packet is integrity-checked against its on-chain ICS-24 commitment hash (`commitmentOk`); relaying refuses packets that fail this check.
- `clients.ts` / `clientstate.ts` / `header.ts` / `proofs.ts` — light-client machinery. `header.ts` is a port of ts-relayer's `buildHeader` (Comet RPC → proto shapes for the 07-tendermint client). `proofs.ts` fetches ABCI store proofs, querying at `proofHeight − 1` because the proof for state at height H lives in block H+1's appHash.
- `relay.ts` — the two relay flows. `relayRecvPacket` broadcasts `MsgRecvPacket` on the **destination** chain; `relayTimeout` broadcasts `MsgTimeout` on the **source** chain (refunding the sender). Both re-check `unreceivedSequences` right before signing (races with public relayers are the common case), require an Active light client, and batch a `MsgUpdateClient` into the same tx when the client hasn't yet seen the needed height. `broadcast` retries once on out-of-gas (code 11) and account-sequence race (code 32), and reports a `noop` result when ibc-go turned a redundant relay into an event-less success.
- `errors.ts` — `RelayError` with typed codes (`already-relayed`, `client-expired`, `timeout-not-reached`, `user-rejected`, `stale-client`, `bad-packet`, …). UI behavior keys off these codes (e.g. `user-rejected` keeps the relay modal open).
- `adapters.ts` — domain → display mapping, plus `classifyPacket`: timeout elapsed (vs the **destination** chain's clock/height, not wall clock) → `MsgTimeout`; near-timeout or older than 15 min → warn; else pending.

Sequences, heights, and timeout timestamps are `bigint` throughout `lib/` — keep them that way; only `adapters.ts`/`format.ts` convert to strings for display.

### State and UI

- `src/stores/` — zustand. `walletStore` manages Keplr connection and per-chain addresses; it persists only the `wasConnected` flag (addresses deliberately never persisted — they go stale across keystore changes). `historyStore` persists completed relays; `toastStore` is ephemeral.
- `src/hooks/` — react-query polling (`usePendingPackets`: 15 s interval per selected route; `useChainInfo` for latest blocks), Keplr keystore-change events, and `useRelayMutation` which wires `relay.ts` results into history + toasts.
- `src/components/` — presentational components receiving props from `App.tsx`, which owns route selection, filtering, and the relay modal.
