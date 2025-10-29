import hre from "hardhat";

const { ethers } = hre as typeof hre & { ethers: any };

export { ethers };
export default hre;
