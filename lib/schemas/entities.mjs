import { z } from "zod";
import protocolTags from "../../data/protocol-tags.json" with { type: "json" };

const categories = ["defi", "exchange", "wallet", "anchor", "issuer", "other"];
const tags = Object.keys(protocolTags);
const address = z.string().regex(/^[GC][A-Z2-7]{55}$/);
const label = z.string().refine((value) => value.trim().length > 0);

const entitySchema = z.object({
  name: label,
  category: z.enum(categories),
  protocol: label,
  tag: z.enum(tags).optional(),
});

export const entityRegistrySchema = z.record(z.string(), z.unknown()).superRefine((registry, context) => {
  for (const [id, entity] of Object.entries(registry)) {
    const addressResult = address.safeParse(id);
    if (!addressResult.success) {
      for (const issue of addressResult.error.issues) context.addIssue({ ...issue, path: [id] });
    }

    const entityResult = entitySchema.safeParse(entity);
    if (!entityResult.success) {
      for (const issue of entityResult.error.issues) context.addIssue({ ...issue, path: [id, ...issue.path] });
    }
  }
});

export { categories, tags };
