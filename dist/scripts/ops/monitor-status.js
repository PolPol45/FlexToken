"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.main = main;
require("dotenv/config");
const axios_1 = __importDefault(require("axios"));
const fs_1 = require("fs");
const path_1 = require("path");
const hardhat_runtime_1 = require("./hardhat-runtime");
const basket_helpers_1 = require("./basket-helpers");
const ZERO_ADDRESS = hardhat_runtime_1.ethers.ZeroAddress;
const ZERO_HASH = hardhat_runtime_1.ethers.ZeroHash;
function parseArgs() {
    const argv = process.argv.slice(2);
    let network = process.env.HARDHAT_NETWORK || "sepolia";
    let webhookUrl = process.env.MONITORING_WEBHOOK_URL;
    let dryRun = (0, basket_helpers_1.parseDryRunFlag)(argv);
    let outputJson = (process.env.LOG_FORMAT || "").toLowerCase() === "json";
    let outputFile = process.env.MONITOR_OUTPUT_FILE;
    let metricsEndpoint = process.env.MONITOR_METRICS_ENDPOINT;
    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        if (arg === "--network" && i + 1 < argv.length) {
            network = argv[i + 1];
            i += 1;
        }
        else if (arg === "--webhook" && i + 1 < argv.length) {
            webhookUrl = argv[i + 1];
            i += 1;
        }
        else if (arg === "--dry-run" || arg === "--dryRun") {
            dryRun = true;
        }
        else if (arg === "--json") {
            outputJson = true;
        }
        else if ((arg === "--output" || arg === "--output-file") && i + 1 < argv.length) {
            outputFile = argv[++i];
        }
        else if ((arg === "--metrics-endpoint" || arg === "--prom-endpoint") && i + 1 < argv.length) {
            metricsEndpoint = argv[++i];
        }
    }
    return { network, webhookUrl, dryRun, outputJson, outputFile, metricsEndpoint };
}
function formatSeconds(seconds) {
    if (seconds < 60) {
        return `${seconds}s`;
    }
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) {
        const remainder = seconds % 60;
        return remainder ? `${minutes}m ${remainder}s` : `${minutes}m`;
    }
    const hours = Math.floor(minutes / 60);
    const remainderMinutes = minutes % 60;
    return remainderMinutes ? `${hours}h ${remainderMinutes}m` : `${hours}h`;
}
function renderAlert(alert) {
    const scope = alert.basketKey ? `[${alert.basketKey}]` : "[global]";
    const prefix = `${scope} ${alert.code}`;
    return alert.details ? `${prefix}: ${alert.message} (${alert.details})` : `${prefix}: ${alert.message}`;
}
function severityColor(severity) {
    return severity === "critical" ? "#E01E5A" : "#ECB22E";
}
function writeSnapshotReport(filePath, manager, network, alerts, snapshots) {
    const absolute = (0, path_1.resolve)(filePath);
    const dir = (0, path_1.dirname)(absolute);
    if (!(0, fs_1.existsSync)(dir)) {
        (0, fs_1.mkdirSync)(dir, { recursive: true });
    }
    const payload = {
        generatedAt: new Date().toISOString(),
        network,
        manager,
        alerts,
        snapshots,
    };
    (0, fs_1.writeFileSync)(absolute, JSON.stringify(payload, null, 2));
    console.log(`📝 Monitoring snapshot saved to ${absolute}`);
}
function renderPrometheusMetrics(manager, network, snapshots) {
    const lines = [
        "# HELP asiaflex_basket_nav_age_seconds Age of the latest NAV per basket",
        "# TYPE asiaflex_basket_nav_age_seconds gauge",
    ];
    for (const snap of snapshots) {
        lines.push(`asiaflex_basket_nav_age_seconds{basket="${snap.key}",network="${network}",manager="${manager}"} ${snap.navAgeSec}`);
    }
    lines.push("# HELP asiaflex_basket_nav_stale NAV staleness flag (0 ok, 1 stale)");
    lines.push("# TYPE asiaflex_basket_nav_stale gauge");
    for (const snap of snapshots) {
        lines.push(`asiaflex_basket_nav_stale{basket="${snap.key}",network="${network}",manager="${manager}"} ${snap.navStale ? 1 : 0}`);
    }
    lines.push("# HELP asiaflex_basket_proof_consumed Proof consumption flag (0 active, 1 consumed)");
    lines.push("# TYPE asiaflex_basket_proof_consumed gauge");
    for (const snap of snapshots) {
        lines.push(`asiaflex_basket_proof_consumed{basket="${snap.key}",network="${network}",manager="${manager}"} ${snap.proofConsumed ? 1 : 0}`);
    }
    return `${lines.join("\n")}\n`;
}
async function pushMetrics(endpoint, payload, dryRun) {
    if (dryRun) {
        console.log(`[dry-run] Would push metrics to ${endpoint}`);
        return;
    }
    try {
        await axios_1.default.post(endpoint, payload, {
            headers: { "Content-Type": "text/plain" },
        });
        console.log(`📊 Metrics pushed to ${endpoint}`);
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`Failed to push metrics: ${message}`);
    }
}
async function postAlerts(webhookUrl, alerts, snapshots, dryRun, outputJson) {
    if (alerts.length === 0) {
        if (!outputJson) {
            console.log("✅ No monitoring alerts detected");
        }
        return;
    }
    if (!outputJson) {
        console.log("⚠️  Monitoring alerts detected:");
        for (const alert of alerts) {
            console.log(` - ${renderAlert(alert)}`);
        }
    }
    if (!webhookUrl || dryRun) {
        if (dryRun) {
            (0, basket_helpers_1.logDryRunNotice)("Monitoring dry-run: alerts will not be delivered");
        }
        else {
            console.warn("No webhook configured; alerts only logged to console");
        }
        return;
    }
    const criticalCount = alerts.filter((item) => item.severity === "critical").length;
    const warningCount = alerts.length - criticalCount;
    const headline = criticalCount > 0
        ? `AsiaFlex monitor: ${criticalCount} critical, ${warningCount} warnings`
        : `AsiaFlex monitor: ${warningCount} warnings`;
    const attachments = alerts.map((alert) => ({
        color: severityColor(alert.severity),
        title: `${alert.severity.toUpperCase()} ${alert.code}`,
        text: renderAlert(alert),
    }));
    const fields = snapshots.map((snap) => ({
        title: `${snap.key} NAV age`,
        value: `${formatSeconds(snap.navAgeSec)} / threshold ${formatSeconds(snap.stalenessThreshold)}`,
        short: true,
    }));
    try {
        await axios_1.default.post(webhookUrl, {
            text: headline,
            attachments: [
                ...attachments,
                {
                    color: "#439FE0",
                    title: "Basket snapshots",
                    fields,
                },
            ],
        });
        console.log("📨 Alerts delivered to webhook");
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`Failed to deliver webhook alert: ${message}`);
    }
}
async function buildSnapshots(managerAddress) {
    const manager = await (0, basket_helpers_1.getBasketManager)(managerAddress);
    const globalAlerts = [];
    const basketAlerts = [];
    const snapshots = [];
    const paused = await manager.paused();
    if (paused) {
        globalAlerts.push({ severity: "critical", code: "MANAGER_PAUSED", message: "BasketManager is paused" });
    }
    const nowSec = Math.floor(Date.now() / 1000);
    for (const basket of basket_helpers_1.BASKETS) {
        const basketId = await (0, basket_helpers_1.getBasketId)(manager, basket);
        const state = await manager.basketState(basketId);
        const config = await manager.basketConfig(basketId);
        const token = state.token;
        if (!token || token === ZERO_ADDRESS) {
            basketAlerts.push({
                severity: "critical",
                code: "TOKEN_MISSING",
                message: "Basket token address is not registered",
                basketKey: basket.key,
            });
            continue;
        }
        const navTimestamp = Number(state.navTimestamp);
        const stalenessThreshold = Number(config.stalenessThreshold);
        const navAgeSec = navTimestamp > 0 ? Math.max(0, nowSec - navTimestamp) : undefined;
        const navStale = navAgeSec === undefined ? true : navAgeSec > stalenessThreshold;
        if (navTimestamp === 0) {
            basketAlerts.push({
                severity: "warning",
                code: "NAV_NEVER_REFRESHED",
                message: "NAV timestamp is zero; refresh required",
                basketKey: basket.key,
            });
        }
        else if (navStale && navAgeSec !== undefined) {
            basketAlerts.push({
                severity: "critical",
                code: "NAV_STALE",
                message: `NAV age ${formatSeconds(navAgeSec)} exceeds threshold ${formatSeconds(stalenessThreshold)}`,
                basketKey: basket.key,
            });
        }
        const latestProofHash = state.latestProofHash;
        let proofConsumed = false;
        if (!latestProofHash || latestProofHash === ZERO_HASH) {
            basketAlerts.push({
                severity: "warning",
                code: "PROOF_MISSING",
                message: "No active reserve proof registered",
                basketKey: basket.key,
            });
        }
        else {
            proofConsumed = await manager.consumedProofs(latestProofHash);
            if (proofConsumed) {
                basketAlerts.push({
                    severity: "warning",
                    code: "PROOF_CONSUMED",
                    message: "Latest proof hash already consumed; request new attestation",
                    basketKey: basket.key,
                });
            }
        }
        snapshots.push({
            key: basket.key,
            token,
            navAgeSec: navAgeSec ?? 0,
            stalenessThreshold,
            navStale,
            latestProofHash,
            proofConsumed,
        });
    }
    return { globalAlerts, basketAlerts, snapshots };
}
async function main() {
    const { network, webhookUrl, dryRun, outputJson, outputFile, metricsEndpoint } = parseArgs();
    process.env.HARDHAT_NETWORK = network;
    const managerAddress = (0, basket_helpers_1.requireAddressEnv)("BASKET_MANAGER");
    const { globalAlerts, basketAlerts, snapshots } = await buildSnapshots(managerAddress);
    const allAlerts = [...globalAlerts, ...basketAlerts];
    if (outputJson) {
        const payload = {
            timestamp: new Date().toISOString(),
            network,
            manager: managerAddress,
            alerts: allAlerts,
            snapshots,
        };
        console.log(JSON.stringify(payload));
    }
    await postAlerts(webhookUrl, allAlerts, snapshots, dryRun, outputJson);
    if (outputFile) {
        writeSnapshotReport(outputFile, managerAddress, network, allAlerts, snapshots);
    }
    if (metricsEndpoint) {
        const metricsPayload = renderPrometheusMetrics(managerAddress, network, snapshots);
        await pushMetrics(metricsEndpoint, metricsPayload, dryRun);
    }
    const criticalCount = allAlerts.filter((alert) => alert.severity === "critical").length;
    if (criticalCount > 0) {
        process.exitCode = 2;
    }
}
if (require.main === module) {
    main().catch((error) => {
        console.error("Monitoring check failed:", error);
        process.exitCode = 1;
    });
}
