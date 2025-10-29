export interface EcbQuote {
    readonly price: number;
    readonly timestamp: string;
}
export declare function getEcbQuote(symbol: string): EcbQuote | null;
export declare function resetEcbCache(): void;
//# sourceMappingURL=EcbForexFeed.d.ts.map