import { describe, expect, it } from "vitest";
import { formatTokenAmount, parseTokenAmount, formatAddress, MAX_UINT256 } from "../../lib/format";

describe("format helpers", () => {
  it("formats bigints with precision", () => {
    const value = 1234567890000000000n;
    expect(formatTokenAmount(value, 18, 2)).toEqual("1.23");
  });

  it("parses user input respecting decimals", () => {
    const parsed = parseTokenAmount("1.5", 6);
    expect(parsed).toEqual(1_500_000n);
  });

  it("formats addresses", () => {
    expect(formatAddress("0x1234567890abcdef1234567890abcdef12345678", 4)).toEqual("0x1234…5678");
  });

  it("exposes max uint256 constant", () => {
    expect(MAX_UINT256.toString(16)).toHaveLength(64);
  });
});
