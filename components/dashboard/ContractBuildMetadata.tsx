"use client";

import { useQuery } from "@tanstack/react-query";
import { CopyableHash } from "@/components/dashboard/CopyableHash";
import { StellarExpertLink } from "@/components/dashboard/StellarExpertLink";
import {
  formatBuildCount,
  formatExecutableKind,
  formatLastModifiedAt,
  formatLastModifiedLedger,
  formatWasmHash,
  type ContractBuildMetadata as ContractBuildMetadataPayload,
} from "@/lib/entities/contract-build-metadata";

async function fetchContractBuild(
  id: string,
  network: "mainnet" | "testnet",
): Promise<ContractBuildMetadataPayload> {
  const params = new URLSearchParams({ id, network });
  const response = await fetch(`/api/v1/entities/contract-build?${params}`);
  if (!response.ok) throw new Error("Contract build lookup failed");
  return response.json() as Promise<ContractBuildMetadataPayload>;
}

/**
 * Optional WASM hash and build metadata for a selected contract.
 * Lookup failures stay on this panel and render as Unavailable.
 */
export function ContractBuildMetadata({
  id,
  network,
}: {
  id: string;
  network: "mainnet" | "testnet";
}) {
  const { data, isPending, isError } = useQuery<ContractBuildMetadataPayload>({
    queryKey: ["contract-build", network, id],
    queryFn: () => fetchContractBuild(id, network),
    retry: false,
    staleTime: 15 * 60_000,
  });

  const unavailable = isError || (!isPending && !data?.wasmHash && data?.executableKind !== "stellar_asset");
  const hashLabel = isPending
    ? "Loading…"
    : formatWasmHash(data?.wasmHash ?? null);

  return (
    <section
      aria-labelledby="contract-build-heading"
      className="rounded-lg border border-white/10 bg-black/20 p-3"
    >
      <h3
        id="contract-build-heading"
        className="mb-2 text-xs font-semibold text-zinc-400"
      >
        WASM hash and build metadata
      </h3>
      {unavailable && !isPending ? (
        <p className="mb-2 text-sm text-zinc-400" role="status">
          WASM hash and build metadata are unavailable for this contract.
        </p>
      ) : null}
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <dt className="text-xs text-zinc-500">WASM hash</dt>
          <dd className="mt-1">
            {!isPending && data?.wasmHash ? (
              <CopyableHash hash={data.wasmHash} />
            ) : (
              <p data-testid="detail-wasm-hash" className="text-sm text-zinc-200">
                {hashLabel}
              </p>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-zinc-500">Executable</dt>
          <dd className="text-sm text-zinc-200">
            {isPending ? "Loading…" : formatExecutableKind(data?.executableKind ?? "unknown")}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-zinc-500">Last modified ledger</dt>
          <dd className="text-sm text-zinc-200">
            {isPending
              ? "Loading…"
              : formatLastModifiedLedger(data?.lastModifiedLedger ?? null)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-zinc-500">Last modified</dt>
          <dd className="text-sm text-zinc-200">
            {isPending
              ? "Loading…"
              : formatLastModifiedAt(data?.lastModifiedAt ?? null)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-zinc-500">Code version</dt>
          <dd className="text-sm text-zinc-200">
            {isPending ? "Loading…" : formatBuildCount(data?.codeExtVersion ?? null)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-zinc-500">WASM functions</dt>
          <dd className="text-sm text-zinc-200">
            {isPending ? "Loading…" : formatBuildCount(data?.functionCount ?? null)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-zinc-500">WASM exports</dt>
          <dd className="text-sm text-zinc-200">
            {isPending ? "Loading…" : formatBuildCount(data?.exportCount ?? null)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-zinc-500">WASM instructions</dt>
          <dd className="text-sm text-zinc-200">
            {isPending
              ? "Loading…"
              : formatBuildCount(data?.instructionCount ?? null)}
          </dd>
        </div>
      </dl>
      <div className="mt-2">
        <StellarExpertLink address={id} type="contract" />
      </div>
      <p className="mt-2 text-[11px] text-zinc-600">
        Hash and cost-input counts come from Hubble ledger-entry rows or Horizon
        when those sources publish them. They identify the uploaded WASM, not a
        verified source build. See{" "}
        <code className="rounded bg-black/30 px-1 py-0.5">
          docs/contract-build-metadata.md
        </code>{" "}
        for trust limits.
      </p>
    </section>
  );
}
