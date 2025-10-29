export type PriceEntry = {
    readonly price: number;
    readonly decimals?: number;
    readonly source?: string;
};
export type PriceBook = Record<string, PriceEntry>;
export interface SeedOracleOptions {
    readonly oracleAddress: string;
    readonly signerAddress?: string;
    readonly symbols: readonly string[];
    readonly priceBook: PriceBook;
    readonly timestamp?: number;
    readonly dryRun?: boolean;
}
export declare function loadPriceBook(path: string): PriceBook;
export declare function seedOraclePrices({ oracleAddress, signerAddress, symbols, priceBook, timestamp, dryRun, }: SeedOracleOptions): Promise<string[]>;
//# sourceMappingURL=oracle-seeder.d.ts.map