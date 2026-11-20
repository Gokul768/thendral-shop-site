export interface OwnedShopRef {
  id?: string | null;
  user?: { id?: string | null } | null;
}

export function hasOwnShop(
  shop: OwnedShopRef | null | undefined,
  userId: string | null | undefined,
): boolean {
  return Boolean(shop?.id && userId && shop.user?.id === userId);
}

/**
 * Existing accounts with a real shop go to the dashboard.
 * A new or incomplete registration, with no shop record, continues through terms/disclaimer.
 */
export function resolvePostLoginRoute(options: {
  isNewUser: boolean;
  shop: OwnedShopRef | null | undefined;
  userId: string | null | undefined;
}): "/dashboard" | "/terms" {
  if (!options.isNewUser && hasOwnShop(options.shop, options.userId)) {
    return "/dashboard";
  }
  return "/terms";
}

/**
 * Resolves the destination for an authenticated user based on shop ownership and terms acceptance:
 * - If user owns a registered shop: /dashboard
 * - Else if terms/disclaimer accepted: /register
 * - Otherwise: /terms
 */
export function resolveOnboardingRoute(options: {
  shop: OwnedShopRef | null | undefined;
  userId: string | null | undefined;
  hasAcceptedTerms: boolean;
}): "/dashboard" | "/register" | "/terms" {
  if (hasOwnShop(options.shop, options.userId)) {
    return "/dashboard";
  }
  if (options.hasAcceptedTerms) {
    return "/register";
  }
  return "/terms";
}
