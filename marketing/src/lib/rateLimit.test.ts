import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isVenueNetwork, signupIpDailyRule } from "./rateLimit";

describe("isVenueNetwork", () => {
  it("returns false when VENUE_NETWORKS is not set", () => {
    const previous = process.env.VENUE_NETWORKS;
    try {
      delete process.env.VENUE_NETWORKS;
      assert.equal(isVenueNetwork("203.0.113.1"), false);
    } finally {
      if (previous === undefined) delete process.env.VENUE_NETWORKS;
      else process.env.VENUE_NETWORKS = previous;
    }
  });

  it("returns true for a listed IPv4 network", () => {
    const previous = process.env.VENUE_NETWORKS;
    process.env.VENUE_NETWORKS = "203.0.113.1,198.51.100.5";
    try {
      assert.equal(isVenueNetwork("203.0.113.1"), true);
      assert.equal(isVenueNetwork("198.51.100.5"), true);
      assert.equal(isVenueNetwork("192.0.2.99"), false);
    } finally {
      if (previous === undefined) delete process.env.VENUE_NETWORKS;
      else process.env.VENUE_NETWORKS = previous;
    }
  });

  it("matches case-insensitively for IPv6 /64 prefixes", () => {
    const previous = process.env.VENUE_NETWORKS;
    process.env.VENUE_NETWORKS = "2001:db8:1:2::/64";
    try {
      assert.equal(isVenueNetwork("2001:db8:1:2::/64"), true);
      assert.equal(isVenueNetwork("2001:DB8:1:2::/64"), true);
      assert.equal(isVenueNetwork("2001:db8:3:4::/64"), false);
    } finally {
      if (previous === undefined) delete process.env.VENUE_NETWORKS;
      else process.env.VENUE_NETWORKS = previous;
    }
  });
});

describe("signupIpDailyRule", () => {
  it("returns default 30 for non-venue networks", () => {
    const previous = process.env.VENUE_NETWORKS;
    try {
      delete process.env.VENUE_NETWORKS;
      assert.equal(signupIpDailyRule("192.0.2.1").max, 30);
      assert.equal(signupIpDailyRule().max, 30);
    } finally {
      if (previous === undefined) delete process.env.VENUE_NETWORKS;
      else process.env.VENUE_NETWORKS = previous;
    }
  });

  it("returns 300 for a venue network", () => {
    const prevNetworks = process.env.VENUE_NETWORKS;
    const prevLimit = process.env.SIGNUP_IP_DAILY_LIMIT_VENUE;
    process.env.VENUE_NETWORKS = "203.0.113.1";
    try {
      delete process.env.SIGNUP_IP_DAILY_LIMIT_VENUE;
      assert.equal(signupIpDailyRule("203.0.113.1").max, 300);
      assert.equal(signupIpDailyRule("192.0.2.99").max, 30);
    } finally {
      if (prevNetworks === undefined) delete process.env.VENUE_NETWORKS;
      else process.env.VENUE_NETWORKS = prevNetworks;
      if (prevLimit === undefined) delete process.env.SIGNUP_IP_DAILY_LIMIT_VENUE;
      else process.env.SIGNUP_IP_DAILY_LIMIT_VENUE = prevLimit;
    }
  });

  it("reads SIGNUP_IP_DAILY_LIMIT_VENUE from env", () => {
    const prevNetworks = process.env.VENUE_NETWORKS;
    const prevLimit = process.env.SIGNUP_IP_DAILY_LIMIT_VENUE;
    process.env.VENUE_NETWORKS = "203.0.113.1";
    process.env.SIGNUP_IP_DAILY_LIMIT_VENUE = "500";
    try {
      assert.equal(signupIpDailyRule("203.0.113.1").max, 500);
    } finally {
      if (prevNetworks === undefined) delete process.env.VENUE_NETWORKS;
      else process.env.VENUE_NETWORKS = prevNetworks;
      if (prevLimit === undefined) delete process.env.SIGNUP_IP_DAILY_LIMIT_VENUE;
      else process.env.SIGNUP_IP_DAILY_LIMIT_VENUE = prevLimit;
    }
  });
});
