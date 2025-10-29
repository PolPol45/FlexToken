import { GoogleCheckResult } from "./GoogleFinanceChecker";
export type CompositeStatus = "ok" | "warning" | "error";
export interface CompositePriceCheck {
    readonly symbol: string;
    readonly providerPrice: number;
    readonly status: CompositeStatus;
    readonly google?: GoogleCheckResult;
    readonly ecb?: {
        readonly price: number;
        readonly diffPct: number;
        readonly timestamp: string;
        readonly threshold: number;
    };
    readonly messages: string[];
}
export declare function validateCompositePrice(symbolInput: string, providerPrice: number): Promise<CompositePriceCheck>;
//# sourceMappingURL=CompositePriceChecker.d.ts.map