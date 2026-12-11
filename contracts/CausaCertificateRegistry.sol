// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title CausaCertificateRegistry
/// @notice Anchors SHA-256 certificate digests on an EVM-compatible Meta Earth network.
/// @dev Stores no PDF, personal data, or certificate contents. Registration is append-only.
contract CausaCertificateRegistry {
    address public owner;

    struct Record {
        uint64 registeredAt;
        address registeredBy;
    }

    mapping(bytes32 => Record) private records;

    event CertificateRegistered(
        bytes32 indexed sha256Digest,
        address indexed registeredBy,
        uint64 registeredAt
    );

    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    error NotOwner();
    error ZeroAddress();
    error InvalidDigest();
    error AlreadyRegistered();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor() {
        owner = msg.sender;
        emit OwnershipTransferred(address(0), msg.sender);
    }

    /// @notice Register a SHA-256 digest exactly once.
    /// @param digest The 32-byte SHA-256 hash of the final certificate PDF.
    function registerCertificate(bytes32 digest) external onlyOwner {
        if (digest == bytes32(0)) revert InvalidDigest();
        if (records[digest].registeredAt != 0) revert AlreadyRegistered();

        uint64 timestamp = uint64(block.timestamp);
        records[digest] = Record({
            registeredAt: timestamp,
            registeredBy: msg.sender
        });

        emit CertificateRegistered(digest, msg.sender, timestamp);
    }

    /// @notice Check whether a certificate digest has been registered.
    function verifyCertificate(bytes32 digest)
        external
        view
        returns (bool registered, uint64 registeredAt, address registeredBy)
    {
        Record memory record = records[digest];
        return (
            record.registeredAt != 0,
            record.registeredAt,
            record.registeredBy
        );
    }

    /// @notice Transfer registry administration to another EVM address.
    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert ZeroAddress();
        address previousOwner = owner;
        owner = newOwner;
        emit OwnershipTransferred(previousOwner, newOwner);
    }
}
