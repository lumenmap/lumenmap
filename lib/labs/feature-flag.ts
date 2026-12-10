/**
 * Feature-flag gating for the `/labs` experimental charts gallery route (#591).
 */
export function isLabsGalleryEnabled(input: {
  nodeEnv: string | undefined;
  dataSource: string | undefined;
  envFlag: string | undefined;
}): boolean {
  const normalized = input.envFlag?.trim().toLowerCase();
  if (normalized === "false" || normalized === "0") {
    return false;
  }
  if (normalized === "true" || normalized === "1") {
    return true;
  }
  // Hidden in production unless LUMENMAP_ENABLE_LABS=true or running in fixture mode.
  return input.dataSource === "fixture" || input.nodeEnv === "development";
}

export function labsGalleryIsEnabled(): boolean {
  return isLabsGalleryEnabled({
    nodeEnv: process.env.NODE_ENV,
    dataSource: process.env.LUMENMAP_DATA_SOURCE,
    envFlag: process.env.LUMENMAP_ENABLE_LABS,
  });
}
