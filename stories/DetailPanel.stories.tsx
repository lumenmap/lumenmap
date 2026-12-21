import type { Meta, StoryObj } from "@storybook/react-vite";
import { DetailPanel } from "@/components/dashboard/DetailPanel";
import {
  accountNode,
  contractNode,
  jsonResponse,
  pendingFetch,
} from "./fixtures";

const meta = {
  title: "Dashboard/DetailPanel",
  component: DetailPanel,
  decorators: [
    (Story) => (
      <div className="max-w-md">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof DetailPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Account: Story = {
  parameters: {
    dashboard: { selectedNode: accountNode },
    fetchHandler: () =>
      jsonResponse({ firstSeenAt: "2024-01-01T00:00:00.000Z", source: "fixture" }),
  },
};

export const Contract: Story = {
  parameters: {
    dashboard: { selectedNode: contractNode },
    fetchHandler: (input: RequestInfo) => {
      const url = String(input);
      if (url.includes("/contract-build")) {
        return jsonResponse({
          wasmHash:
            "4a64c8c8502df326f4ce06d98998dc7d8a61575a11d6c0fbd4c60d10dfe28ffa",
          executableKind: "wasm",
          lastModifiedLedger: 51340700,
          lastModifiedAt: "2024-04-21T20:20:23.000Z",
          codeExtVersion: 1,
          functionCount: 12,
          exportCount: 4,
          instructionCount: 1800,
          source: "fixture",
        });
      }
      return jsonResponse({
        firstSeenAt: "2025-03-10T00:00:00.000Z",
        source: "fixture",
      });
    },
  },
};

export const Loading: Story = {
  parameters: { dashboard: { selectedNode: accountNode, isLoading: true } },
};

export const FirstSeenLoading: Story = {
  parameters: {
    dashboard: { selectedNode: accountNode },
    fetchHandler: pendingFetch,
  },
};

export const FirstSeenError: Story = {
  parameters: {
    dashboard: { selectedNode: accountNode },
    fetchHandler: () => jsonResponse({ message: "Lookup failed" }, 500),
  },
};

export const NothingSelected: Story = {
  parameters: { dashboard: { selectedNode: null } },
};
