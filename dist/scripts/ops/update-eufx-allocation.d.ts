import "dotenv/config";
declare function buildCanonicalAssets(): {
    assetId: string;
    weightBps: import("ethers").BigNumberish;
    isBond: boolean;
    accrualBps: import("ethers").BigNumberish;
}[];
declare function main(): Promise<void>;
export { main, buildCanonicalAssets };
//# sourceMappingURL=update-eufx-allocation.d.ts.map