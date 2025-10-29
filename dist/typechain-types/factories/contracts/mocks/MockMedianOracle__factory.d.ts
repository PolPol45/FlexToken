import { ContractFactory, ContractTransactionResponse } from "ethers";
import type { Signer, AddressLike, ContractDeployTransaction, ContractRunner } from "ethers";
import type { NonPayableOverrides } from "../../../common";
import type { MockMedianOracle, MockMedianOracleInterface } from "../../../contracts/mocks/MockMedianOracle";
type MockMedianOracleConstructorParams = [signer?: Signer] | ConstructorParameters<typeof ContractFactory>;
export declare class MockMedianOracle__factory extends ContractFactory {
    constructor(...args: MockMedianOracleConstructorParams);
    getDeployTransaction(admin: AddressLike, overrides?: NonPayableOverrides & {
        from?: string;
    }): Promise<ContractDeployTransaction>;
    deploy(admin: AddressLike, overrides?: NonPayableOverrides & {
        from?: string;
    }): Promise<MockMedianOracle & {
        deploymentTransaction(): ContractTransactionResponse;
    }>;
    connect(runner: ContractRunner | null): MockMedianOracle__factory;
    static readonly bytecode = "0x608060405234801561001057600080fd5b506040516108a33803806108a383398101604081905261002f91610118565b61003a60008261006c565b506100657fde88772519aecb8ef5969f48549d9b26132e5593b3fc798955a547f63c01ecf48261006c565b5050610148565b6000828152602081815260408083206001600160a01b038516845290915281205460ff1661010e576000838152602081815260408083206001600160a01b03861684529091529020805460ff191660011790556100c63390565b6001600160a01b0316826001600160a01b0316847f2f8788117e7eff1d82e926ec794901d17c78024a50270940304540a733656f0d60405160405180910390a4506001610112565b5060005b92915050565b60006020828403121561012a57600080fd5b81516001600160a01b038116811461014157600080fd5b9392505050565b61074c806101576000396000f3fe608060405234801561001057600080fd5b50600436106100b45760003560e01c806343fa62111161007157806343fa6211146101e85780635f23a9111461029e57806391d14854146102c5578063a0f93487146102d8578063a217fddf146102eb578063d547741f146102f357600080fd5b806301ffc9a7146100b9578063248a9ca3146100e15780632f2ff15d1461011257806331d98b3f1461012757806336568abe146101b357806337c48202146101c6575b600080fd5b6100cc6100c736600461062f565b610306565b60405190151581526020015b60405180910390f35b6101046100ef366004610660565b60009081526020819052604090206001015490565b6040519081526020016100d8565b610125610120366004610679565b61033d565b005b610188610135366004610660565b600090815260016020818152604092839020835160808101855281548082529382015492810183905260029091015460ff8082169583018690526101009091041615156060909101819052919390929190565b6040516100d89493929190938452602084019290925260ff1660408301521515606082015260800190565b6101256101c1366004610679565b610368565b6100cc6101d4366004610660565b600090815260016020526040902054151590565b6102666101f6366004610660565b6040805160808101825260008082526020820181905291810182905260608101919091525060009081526001602081815260409283902083516080810185528154815292810154918301919091526002015460ff8082169383019390935261010090049091161515606082015290565b6040516100d89190815181526020808301519082015260408083015160ff169082015260609182015115159181019190915260800190565b6101047fde88772519aecb8ef5969f48549d9b26132e5593b3fc798955a547f63c01ecf481565b6100cc6102d3366004610679565b6103a0565b6101256102e63660046106b5565b6103c9565b610104600081565b610125610301366004610679565b6104bf565b60006001600160e01b03198216637965db0b60e01b148061033757506301ffc9a760e01b6001600160e01b03198316145b92915050565b600082815260208190526040902060010154610358816104e4565b61036283836104f1565b50505050565b6001600160a01b03811633146103915760405163334bd91960e11b815260040160405180910390fd5b61039b8282610583565b505050565b6000918252602082815260408084206001600160a01b0393909316845291905290205460ff1690565b7fde88772519aecb8ef5969f48549d9b26132e5593b3fc798955a547f63c01ecf46103f3816104e4565b60408051608081018252868152602080820187815260ff8088168486019081528715156060860190815260008d815260019586905287902095518655925193850193909355915160029093018054915115156101000261ffff1990921693909216929092179190911790555186907fb8a4524f696f5e5af9787c870781a3fa6841c4641c8ddb007cc084f70ac5d0c5906104af908890889088908890938452602084019290925260ff1660408301521515606082015260800190565b60405180910390a2505050505050565b6000828152602081905260409020600101546104da816104e4565b6103628383610583565b6104ee81336105ee565b50565b60006104fd83836103a0565b61057b576000838152602081815260408083206001600160a01b03861684529091529020805460ff191660011790556105333390565b6001600160a01b0316826001600160a01b0316847f2f8788117e7eff1d82e926ec794901d17c78024a50270940304540a733656f0d60405160405180910390a4506001610337565b506000610337565b600061058f83836103a0565b1561057b576000838152602081815260408083206001600160a01b0386168085529252808320805460ff1916905551339286917ff6391f5c32d9c69d2a47ea670b442974b53935d1edc7fd64eb21e047a839171b9190a4506001610337565b6105f882826103a0565b61062b5760405163e2517d3f60e01b81526001600160a01b03821660048201526024810183905260440160405180910390fd5b5050565b60006020828403121561064157600080fd5b81356001600160e01b03198116811461065957600080fd5b9392505050565b60006020828403121561067257600080fd5b5035919050565b6000806040838503121561068c57600080fd5b8235915060208301356001600160a01b03811681146106aa57600080fd5b809150509250929050565b600080600080600060a086880312156106cd57600080fd5b853594506020860135935060408601359250606086013560ff811681146106f357600080fd5b91506080860135801515811461070857600080fd5b80915050929550929590935056fea26469706673582212201d32b25f2841480582554916c8aef810684ac74a797aa430b6420faa20be204c64736f6c634300081a0033";
    static readonly abi: readonly [{
        readonly inputs: readonly [{
            readonly internalType: "address";
            readonly name: "admin";
            readonly type: "address";
        }];
        readonly stateMutability: "nonpayable";
        readonly type: "constructor";
    }, {
        readonly inputs: readonly [];
        readonly name: "AccessControlBadConfirmation";
        readonly type: "error";
    }, {
        readonly inputs: readonly [{
            readonly internalType: "address";
            readonly name: "account";
            readonly type: "address";
        }, {
            readonly internalType: "bytes32";
            readonly name: "neededRole";
            readonly type: "bytes32";
        }];
        readonly name: "AccessControlUnauthorizedAccount";
        readonly type: "error";
    }, {
        readonly anonymous: false;
        readonly inputs: readonly [{
            readonly indexed: true;
            readonly internalType: "bytes32";
            readonly name: "assetId";
            readonly type: "bytes32";
        }, {
            readonly indexed: false;
            readonly internalType: "uint256";
            readonly name: "price";
            readonly type: "uint256";
        }, {
            readonly indexed: false;
            readonly internalType: "uint256";
            readonly name: "updatedAt";
            readonly type: "uint256";
        }, {
            readonly indexed: false;
            readonly internalType: "uint8";
            readonly name: "decimals";
            readonly type: "uint8";
        }, {
            readonly indexed: false;
            readonly internalType: "bool";
            readonly name: "degraded";
            readonly type: "bool";
        }];
        readonly name: "PriceUpdated";
        readonly type: "event";
    }, {
        readonly anonymous: false;
        readonly inputs: readonly [{
            readonly indexed: true;
            readonly internalType: "bytes32";
            readonly name: "role";
            readonly type: "bytes32";
        }, {
            readonly indexed: true;
            readonly internalType: "bytes32";
            readonly name: "previousAdminRole";
            readonly type: "bytes32";
        }, {
            readonly indexed: true;
            readonly internalType: "bytes32";
            readonly name: "newAdminRole";
            readonly type: "bytes32";
        }];
        readonly name: "RoleAdminChanged";
        readonly type: "event";
    }, {
        readonly anonymous: false;
        readonly inputs: readonly [{
            readonly indexed: true;
            readonly internalType: "bytes32";
            readonly name: "role";
            readonly type: "bytes32";
        }, {
            readonly indexed: true;
            readonly internalType: "address";
            readonly name: "account";
            readonly type: "address";
        }, {
            readonly indexed: true;
            readonly internalType: "address";
            readonly name: "sender";
            readonly type: "address";
        }];
        readonly name: "RoleGranted";
        readonly type: "event";
    }, {
        readonly anonymous: false;
        readonly inputs: readonly [{
            readonly indexed: true;
            readonly internalType: "bytes32";
            readonly name: "role";
            readonly type: "bytes32";
        }, {
            readonly indexed: true;
            readonly internalType: "address";
            readonly name: "account";
            readonly type: "address";
        }, {
            readonly indexed: true;
            readonly internalType: "address";
            readonly name: "sender";
            readonly type: "address";
        }];
        readonly name: "RoleRevoked";
        readonly type: "event";
    }, {
        readonly inputs: readonly [];
        readonly name: "DEFAULT_ADMIN_ROLE";
        readonly outputs: readonly [{
            readonly internalType: "bytes32";
            readonly name: "";
            readonly type: "bytes32";
        }];
        readonly stateMutability: "view";
        readonly type: "function";
    }, {
        readonly inputs: readonly [];
        readonly name: "FEED_ROLE";
        readonly outputs: readonly [{
            readonly internalType: "bytes32";
            readonly name: "";
            readonly type: "bytes32";
        }];
        readonly stateMutability: "view";
        readonly type: "function";
    }, {
        readonly inputs: readonly [{
            readonly internalType: "bytes32";
            readonly name: "assetId";
            readonly type: "bytes32";
        }];
        readonly name: "getPrice";
        readonly outputs: readonly [{
            readonly internalType: "uint256";
            readonly name: "price";
            readonly type: "uint256";
        }, {
            readonly internalType: "uint256";
            readonly name: "updatedAt";
            readonly type: "uint256";
        }, {
            readonly internalType: "uint8";
            readonly name: "decimals";
            readonly type: "uint8";
        }, {
            readonly internalType: "bool";
            readonly name: "degraded";
            readonly type: "bool";
        }];
        readonly stateMutability: "view";
        readonly type: "function";
    }, {
        readonly inputs: readonly [{
            readonly internalType: "bytes32";
            readonly name: "assetId";
            readonly type: "bytes32";
        }];
        readonly name: "getPriceData";
        readonly outputs: readonly [{
            readonly components: readonly [{
                readonly internalType: "uint256";
                readonly name: "price";
                readonly type: "uint256";
            }, {
                readonly internalType: "uint256";
                readonly name: "updatedAt";
                readonly type: "uint256";
            }, {
                readonly internalType: "uint8";
                readonly name: "decimals";
                readonly type: "uint8";
            }, {
                readonly internalType: "bool";
                readonly name: "degraded";
                readonly type: "bool";
            }];
            readonly internalType: "struct IMedianOracle.PriceData";
            readonly name: "";
            readonly type: "tuple";
        }];
        readonly stateMutability: "view";
        readonly type: "function";
    }, {
        readonly inputs: readonly [{
            readonly internalType: "bytes32";
            readonly name: "role";
            readonly type: "bytes32";
        }];
        readonly name: "getRoleAdmin";
        readonly outputs: readonly [{
            readonly internalType: "bytes32";
            readonly name: "";
            readonly type: "bytes32";
        }];
        readonly stateMutability: "view";
        readonly type: "function";
    }, {
        readonly inputs: readonly [{
            readonly internalType: "bytes32";
            readonly name: "role";
            readonly type: "bytes32";
        }, {
            readonly internalType: "address";
            readonly name: "account";
            readonly type: "address";
        }];
        readonly name: "grantRole";
        readonly outputs: readonly [];
        readonly stateMutability: "nonpayable";
        readonly type: "function";
    }, {
        readonly inputs: readonly [{
            readonly internalType: "bytes32";
            readonly name: "assetId";
            readonly type: "bytes32";
        }];
        readonly name: "hasPrice";
        readonly outputs: readonly [{
            readonly internalType: "bool";
            readonly name: "";
            readonly type: "bool";
        }];
        readonly stateMutability: "view";
        readonly type: "function";
    }, {
        readonly inputs: readonly [{
            readonly internalType: "bytes32";
            readonly name: "role";
            readonly type: "bytes32";
        }, {
            readonly internalType: "address";
            readonly name: "account";
            readonly type: "address";
        }];
        readonly name: "hasRole";
        readonly outputs: readonly [{
            readonly internalType: "bool";
            readonly name: "";
            readonly type: "bool";
        }];
        readonly stateMutability: "view";
        readonly type: "function";
    }, {
        readonly inputs: readonly [{
            readonly internalType: "bytes32";
            readonly name: "role";
            readonly type: "bytes32";
        }, {
            readonly internalType: "address";
            readonly name: "callerConfirmation";
            readonly type: "address";
        }];
        readonly name: "renounceRole";
        readonly outputs: readonly [];
        readonly stateMutability: "nonpayable";
        readonly type: "function";
    }, {
        readonly inputs: readonly [{
            readonly internalType: "bytes32";
            readonly name: "role";
            readonly type: "bytes32";
        }, {
            readonly internalType: "address";
            readonly name: "account";
            readonly type: "address";
        }];
        readonly name: "revokeRole";
        readonly outputs: readonly [];
        readonly stateMutability: "nonpayable";
        readonly type: "function";
    }, {
        readonly inputs: readonly [{
            readonly internalType: "bytes32";
            readonly name: "assetId";
            readonly type: "bytes32";
        }, {
            readonly internalType: "uint256";
            readonly name: "price";
            readonly type: "uint256";
        }, {
            readonly internalType: "uint256";
            readonly name: "updatedAt";
            readonly type: "uint256";
        }, {
            readonly internalType: "uint8";
            readonly name: "decimals";
            readonly type: "uint8";
        }, {
            readonly internalType: "bool";
            readonly name: "degraded";
            readonly type: "bool";
        }];
        readonly name: "setPrice";
        readonly outputs: readonly [];
        readonly stateMutability: "nonpayable";
        readonly type: "function";
    }, {
        readonly inputs: readonly [{
            readonly internalType: "bytes4";
            readonly name: "interfaceId";
            readonly type: "bytes4";
        }];
        readonly name: "supportsInterface";
        readonly outputs: readonly [{
            readonly internalType: "bool";
            readonly name: "";
            readonly type: "bool";
        }];
        readonly stateMutability: "view";
        readonly type: "function";
    }];
    static createInterface(): MockMedianOracleInterface;
    static connect(address: string, runner?: ContractRunner | null): MockMedianOracle;
}
export {};
//# sourceMappingURL=MockMedianOracle__factory.d.ts.map