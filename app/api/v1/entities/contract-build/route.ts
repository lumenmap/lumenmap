import { loadContractBuildMetadata } from "@/lib/entities/contract-build-metadata-data";
import { isDashboardNetworkId, resolveDashboardNetwork } from "@/lib/network";
import { enforceRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limited = enforceRateLimit(request, "v1");
  if (limited) return limited;
  const params = new URL(request.url).searchParams;
  const id = params.get("id");
  const network = params.get("network");
  if (!id || !/^C[A-Z2-7]{55}$/.test(id)) {
    return Response.json(
      { code: "INVALID_ID", message: "Enter a Stellar contract address." },
      { status: 400 },
    );
  }
  if (network !== null && !isDashboardNetworkId(network)) {
    return Response.json(
      { code: "INVALID_NETWORK", message: "Unsupported network." },
      { status: 400 },
    );
  }
  const metadata = await loadContractBuildMetadata(
    id,
    resolveDashboardNetwork(network),
  );
  return Response.json(metadata, {
    headers: { "Cache-Control": "public, max-age=900, s-maxage=900" },
  });
}
