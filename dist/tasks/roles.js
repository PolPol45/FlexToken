"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = require("fs");
const path_1 = require("path");
const config_1 = require("hardhat/config");
const ethers_1 = require("ethers");
const ROLE_MAP = {
    TREASURY_ROLE: "0xe1dcbdb91df27212a29bc27177c840cf2f819ecf2187432e1fac86c2dd5dfca9",
    ORACLE_MANAGER_ROLE: "0x78dd1f787c01e939218bbfda83a2e563e1eeae5a120b4b4f1253a6a63b9e45fe",
    RESERVE_AUDITOR_ROLE: "0x7b11aa1c3d31779042f2f20c89c8fd4264c3dcbb2405026a7566bbb6d6f74d30",
    DEFAULT_ADMIN_ROLE: "0x0000000000000000000000000000000000000000000000000000000000000000",
};
function resolveManagerAddress(hre, override) {
    const network = hre.network.name;
    const upper = network.toUpperCase();
    const candidates = [
        override,
        process.env.BASKET_MANAGER,
        process.env[`BASKET_MANAGER_${upper}`],
    ].filter((value) => !!value);
    if (candidates.length === 0) {
        const deploymentsFile = (0, path_1.join)(process.cwd(), "deployments", `${network}.json`);
        if ((0, fs_1.existsSync)(deploymentsFile)) {
            try {
                const parsed = JSON.parse((0, fs_1.readFileSync)(deploymentsFile, "utf8"));
                const candidate = parsed?.addresses?.BasketManager;
                if (candidate && /^0x[a-fA-F0-9]{40}$/.test(candidate) && candidate !== "0x0000000000000000000000000000000000000000") {
                    return candidate;
                }
            }
            catch (error) {
                console.warn(`Impossibile leggere ${deploymentsFile}: ${error.message}`);
            }
        }
        throw new Error(`Imposta BASKET_MANAGER, BASKET_MANAGER_${upper} oppure popola deployments/${network}.json (addresses.BasketManager).`);
    }
    const managerAddress = candidates[0];
    if (!/^0x[a-fA-F0-9]{40}$/.test(managerAddress)) {
        throw new Error(`Indirizzo BasketManager non valido: ${managerAddress}`);
    }
    return managerAddress;
}
(0, config_1.task)("roles:list", "Mostra lo stato dei ruoli principali")
    .addOptionalParam("account", "Account da verificare (default = signer[0])")
    .addOptionalParam("manager", "Indirizzo del BasketManager (override BASKET_MANAGER)")
    .setAction(async ({ account, manager: managerOverride }, hre) => {
    const managerAddress = resolveManagerAddress(hre, managerOverride);
    const [defaultSigner] = await hre.ethers.getSigners();
    const target = (0, ethers_1.getAddress)(account ?? (await defaultSigner.getAddress()));
    const manager = await hre.ethers.getContractAt("BasketManager", managerAddress);
    console.log(`Ruoli per ${target} su manager ${managerAddress}`);
    for (const [name, role] of Object.entries(ROLE_MAP)) {
        const hasRole = await manager.hasRole(role, target);
        console.log(`- ${name}: ${hasRole ? "✅" : "❌"}`);
    }
});
(0, config_1.task)("roles:grant", "Concede un ruolo ad un account")
    .addParam("role", "Nome del ruolo (TREASURY_ROLE, ORACLE_MANAGER_ROLE, RESERVE_AUDITOR_ROLE, DEFAULT_ADMIN_ROLE)")
    .addParam("account", "Indirizzo destinatario")
    .addOptionalParam("manager", "Indirizzo del BasketManager (override BASKET_MANAGER)")
    .setAction(async ({ role, account, manager: managerOverride }, hre) => {
    const managerAddress = resolveManagerAddress(hre, managerOverride);
    const roleHash = ROLE_MAP[role];
    if (!roleHash) {
        throw new Error(`Ruolo non riconosciuto: ${role}`);
    }
    const manager = await hre.ethers.getContractAt("BasketManager", managerAddress);
    const tx = await manager.grantRole(roleHash, (0, ethers_1.getAddress)(account));
    const receipt = await tx.wait();
    console.log(`✅ Ruolo ${role} assegnato a ${(0, ethers_1.getAddress)(account)} (tx=${tx.hash} gasUsed=${receipt?.gasUsed?.toString()})`);
});
(0, config_1.task)("roles:revoke", "Revoca un ruolo da un account")
    .addParam("role", "Nome del ruolo (TREASURY_ROLE, ORACLE_MANAGER_ROLE, RESERVE_AUDITOR_ROLE, DEFAULT_ADMIN_ROLE)")
    .addParam("account", "Indirizzo da cui revocare il ruolo")
    .addOptionalParam("manager", "Indirizzo del BasketManager (override BASKET_MANAGER)")
    .setAction(async ({ role, account, manager: managerOverride }, hre) => {
    const managerAddress = resolveManagerAddress(hre, managerOverride);
    const roleHash = ROLE_MAP[role];
    if (!roleHash) {
        throw new Error(`Ruolo non riconosciuto: ${role}`);
    }
    const manager = await hre.ethers.getContractAt("BasketManager", managerAddress);
    const tx = await manager.revokeRole(roleHash, (0, ethers_1.getAddress)(account));
    const receipt = await tx.wait();
    console.log(`✅ Ruolo ${role} revocato da ${(0, ethers_1.getAddress)(account)} (tx=${tx.hash} gasUsed=${receipt?.gasUsed?.toString()})`);
});
