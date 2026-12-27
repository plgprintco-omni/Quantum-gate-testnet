// SPDX-License-Identifier: MIT
pragma solidity >=0.8.20;

// Fixed-Supply Lock-and-Release Bridge Vault Token (ZERO mint(), ZERO burn()).
contract BFuzzyTestnet {
    string public constant name = "Bridged FUZZY (Testnet)";
    string public constant symbol = "BFUZZY";
    uint8 public constant decimals = 6;
    uint256 public constant FIXED_SUPPLY = 100_000_000 * 10**6;
    uint256 public constant totalSupply = FIXED_SUPPLY;
    address public immutable bridgeAuthority;

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    mapping(bytes32 => bool) public processedXrplTx;
    mapping(uint256 => uint256) public releasedPerDay;

    bool public paused;
    uint256 public maxReleasePerTx = 25_000_000 * 10**6;
    uint256 public maxReleasePerDay = 50_000_000 * 10**6;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    event BridgeRelease(address indexed to, uint256 amount, string xrplTxHash);
    event BridgeReturnToVault(address indexed from, uint256 amount, string xrplDestination);
    event PausedChanged(bool paused);
    event ReleaseLimitsChanged(uint256 maxReleasePerTx, uint256 maxReleasePerDay);

    modifier onlyAuthority() {
        require(msg.sender == bridgeAuthority, "NOT_BRIDGE_AUTHORITY");
        _;
    }

    constructor() {
        bridgeAuthority = msg.sender;
        // Mint fixed supply ONCE directly into the on-chain Bridge Vault (address(this)).
        // Zero mint() function, zero burn() function — supply stays 100% constant forever.
        balanceOf[address(this)] = FIXED_SUPPLY;
        emit Transfer(address(0), address(this), FIXED_SUPPLY);
    }

    function vaultBalance() external view returns (uint256) {
        return balanceOf[address(this)];
    }

    function circulatingSupply() external view returns (uint256) {
        return FIXED_SUPPLY - balanceOf[address(this)];
    }

    function setPaused(bool value) external onlyAuthority {
        paused = value;
        emit PausedChanged(value);
    }

    function setReleaseLimits(uint256 perTx, uint256 perDay) external onlyAuthority {
        require(perTx > 0 && perDay >= perTx && perDay <= FIXED_SUPPLY, "INVALID_LIMITS");
        maxReleasePerTx = perTx;
        maxReleasePerDay = perDay;
        emit ReleaseLimitsChanged(perTx, perDay);
    }

    // XRPL transaction hashes are 32-byte hexadecimal values. Normalize case so
    // uppercase and lowercase representations cannot release twice.
    function xrplTxKey(string calldata xrplTxHash) public pure returns (bytes32) {
        bytes memory data = bytes(xrplTxHash);
        require(data.length == 64, "INVALID_XRPL_TX");
        for (uint256 i = 0; i < data.length; i++) {
            uint8 c = uint8(data[i]);
            if (c >= 65 && c <= 70) {
                data[i] = bytes1(c + 32);
            } else {
                require((c >= 48 && c <= 57) || (c >= 97 && c <= 102), "INVALID_XRPL_TX");
            }
        }
        return keccak256(data);
    }

    function releaseFromVault(address to, uint256 amount, string calldata xrplTxHash) external onlyAuthority {
        require(!paused, "PAUSED");
        require(to != address(0) && to != address(this), "INVALID_RECIPIENT");
        require(amount > 0, "INVALID_AMOUNT");
        require(amount <= maxReleasePerTx, "TX_LIMIT_EXCEEDED");
        bytes32 key = xrplTxKey(xrplTxHash);
        require(!processedXrplTx[key], "XRPL_TX_ALREADY_PROCESSED");
        uint256 day = block.timestamp / 1 days;
        uint256 released = releasedPerDay[day] + amount;
        require(released <= maxReleasePerDay, "DAILY_LIMIT_EXCEEDED");
        require(balanceOf[address(this)] >= amount, "INSUFFICIENT_VAULT_BALANCE");

        processedXrplTx[key] = true;
        releasedPerDay[day] = released;
        balanceOf[address(this)] -= amount;
        balanceOf[to] += amount;
        emit Transfer(address(this), to, amount);
        emit BridgeRelease(to, amount, xrplTxHash);
    }

    function returnToVault(uint256 amount, string calldata xrplDestination) external {
        require(!paused, "PAUSED");
        require(msg.sender != address(this), "INVALID_SENDER");
        require(amount > 0, "INVALID_AMOUNT");
        require(bytes(xrplDestination).length > 0, "INVALID_XRPL_DESTINATION");
        require(balanceOf[msg.sender] >= amount, "INSUFFICIENT_BALANCE");
        balanceOf[msg.sender] -= amount;
        balanceOf[address(this)] += amount;
        emit Transfer(msg.sender, address(this), amount);
        emit BridgeReturnToVault(msg.sender, amount, xrplDestination);
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        require(to != address(0) && to != address(this), "INVALID_RECIPIENT");
        require(balanceOf[msg.sender] >= amount, "INSUFFICIENT_BALANCE");
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        emit Transfer(msg.sender, to, amount);
        return true;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        require(to != address(0) && to != address(this), "INVALID_RECIPIENT");
        require(balanceOf[from] >= amount, "INSUFFICIENT_BALANCE");
        require(allowance[from][msg.sender] >= amount, "INSUFFICIENT_ALLOWANCE");
        allowance[from][msg.sender] -= amount;
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        emit Transfer(from, to, amount);
        return true;
    }
}
