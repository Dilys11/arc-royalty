// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
// Royalty pool: collaborators each pull their accrued share of all deposits (pull pattern).
contract ArcRoyalty {
    struct Work { address creator; string title; address[] collaborators; uint256[] bps; uint256 totalReceived; uint256 createdAt; }
    Work[] public works;
    mapping(uint256 => mapping(address => uint256)) public withdrawn;
    mapping(address => uint256[]) public myWorks;
    event WorkCreated(uint256 indexed id, address creator, string title);
    event RoyaltyPaid(uint256 indexed id, uint256 amount);
    event Withdrawn(uint256 indexed id, address collaborator, uint256 amount);
    function create(string calldata title, address[] calldata collaborators, uint256[] calldata bps) external {
        require(collaborators.length == bps.length && collaborators.length > 0, "Mismatch");
        uint256 sum; for (uint256 i=0;i<bps.length;i++) sum += bps[i];
        require(sum == 10000, "Must total 100%");
        works.push(Work(msg.sender, title, collaborators, bps, 0, block.timestamp));
        myWorks[msg.sender].push(works.length-1);
        emit WorkCreated(works.length-1, msg.sender, title);
    }
    function pay(uint256 id) external payable { require(msg.value>0,"no"); works[id].totalReceived += msg.value; emit RoyaltyPaid(id, msg.value); }
    function shareOf(uint256 id, address u) public view returns (uint256) {
        Work memory w = works[id];
        for (uint256 i=0;i<w.collaborators.length;i++){
            if (w.collaborators[i] == u) {
                uint256 entitled = w.totalReceived * w.bps[i] / 10000;
                return entitled > withdrawn[id][u] ? entitled - withdrawn[id][u] : 0;
            }
        }
        return 0;
    }
    function withdraw(uint256 id) external {
        uint256 amount = shareOf(id, msg.sender);
        require(amount > 0, "Nothing");
        withdrawn[id][msg.sender] += amount;
        (bool ok,) = payable(msg.sender).call{value: amount}(""); require(ok,"fail");
        emit Withdrawn(id, msg.sender, amount);
    }
    function getWork(uint256 id) external view returns (Work memory) { return works[id]; }
    function getMyWorks(address u) external view returns (uint256[] memory) { return myWorks[u]; }
    function totalWorks() external view returns (uint256) { return works.length; }
}