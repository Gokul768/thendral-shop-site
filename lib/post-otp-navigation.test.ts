import assert from "node:assert/strict";
import { hasOwnShop, resolvePostLoginRoute, resolveOnboardingRoute } from "./post-otp-navigation.ts";

const userId = "user-1";
const shop = { id: "shop-uuid", user: { id: userId } };

assert.equal(
  resolvePostLoginRoute({ isNewUser: false, shop, userId }),
  "/dashboard",
  "existing account with its own shop goes to the dashboard",
);

assert.equal(
  resolvePostLoginRoute({ isNewUser: false, shop: null, userId }),
  "/terms",
  "existing account without a shop continues registration via terms/disclaimer",
);

assert.equal(
  resolvePostLoginRoute({ isNewUser: true, shop, userId }),
  "/terms",
  "OTP success alone does not skip terms/registration for a new user",
);

assert.equal(
  resolvePostLoginRoute({
    isNewUser: false,
    shop: { id: "shop-uuid", user: { id: "someone-else" } },
    userId,
  }),
  "/terms",
  "another user's shop is not used",
);

assert.equal(hasOwnShop({ id: "", user: { id: userId } }, userId), false);
assert.equal(hasOwnShop({ id: "shop-uuid", user: { id: userId } }, userId), true);

// Tests for resolveOnboardingRoute
assert.equal(
  resolveOnboardingRoute({ shop, userId, hasAcceptedTerms: true }),
  "/dashboard",
  "user with own shop goes to dashboard even if terms accepted",
);
assert.equal(
  resolveOnboardingRoute({ shop: null, userId, hasAcceptedTerms: true }),
  "/register",
  "user without shop but accepted terms goes to register",
);
assert.equal(
  resolveOnboardingRoute({ shop: null, userId, hasAcceptedTerms: false }),
  "/terms",
  "user without shop and unaccepted terms goes to terms",
);

console.log("post-otp-navigation: 9 assertions passed");
