const terms = [
  ["account", "Account", "A ledger record with an address, an XLM balance and settings for authorizing transactions."],
  ["active-account", "Active account", "An account that meets the selected activity rule during a time window. One person can use many accounts."],
  ["asset", "Asset", "A unit of value. For a classic issued asset, use the code and issuer together to identify it."],
  ["contract", "Contract", "A program deployed on Stellar that can be called by an account or another contract."],
  ["fee-bump", "Fee-bump", "A transaction wrapper that lets a fee payer cover the network fee for an existing signed transaction."],
  ["horizon", "Horizon", "An HTTP API for querying Stellar records such as balances, payments and transactions."],
  ["hubble", "Hubble", "Historical Stellar data organized for analytical queries. Its latest records can lag behind the network."],
  ["issuer", "Issuer", "The account that creates a classic credit asset. Different issuers can reuse a code."],
  ["ledger", "Ledger", "A numbered step in Stellar history. Each close records the agreed changes to network state."],
  ["liquidity-pool", "Liquidity pool", "A reserve of two assets that traders can exchange against automatically."],
  ["muxed-account", "Muxed account", "An M address combining a base account and a numeric identifier, often used to distinguish customers."],
  ["operation", "Operation", "An instruction inside a transaction, such as a payment. One transaction can contain multiple operations."],
  ["remainder-coverage", "Remainder coverage", "The share of measured activity grouped outside the individually displayed leaders. Check the denominator before comparing charts."],
  ["sac", "SAC", "The Stellar Asset Contract exposes a Stellar asset to contracts through a token interface."],
  ["soroban", "Soroban", "Stellar’s smart contract platform. Its calls can include several nested invocations."],
  ["stroop", "Stroop", "One ten-millionth of an XLM. Fees are often reported in stroops."],
  ["transaction", "Transaction", "A signed group of instructions submitted together. A failed transaction can still incur a fee."],
  ["trustline", "Trustline", "An account entry for holding a particular issued asset, with a limit and an authorization state."],
  ["tvl", "TVL", "Total value locked estimates the value of assets held by a protocol at a point in time."],
] as const;

export function Glossary() {
  return (
    <section id="glossary" aria-labelledby="glossary-title">
      <h2 id="glossary-title" className="text-xl font-semibold">Stellar research glossary</h2>
      <dl className="mt-4 space-y-4 text-sm leading-relaxed">
        {terms.map(([id, term, definition]) => (
          <div key={id} id={`term-${id}`} className="scroll-mt-6">
            <dt className="font-semibold text-white">
              <a className="hover:underline" href={`#term-${id}`}>{term}</a>
            </dt>
            <dd className="text-zinc-300">{definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
