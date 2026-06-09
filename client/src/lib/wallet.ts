/**
 * Client-side wallet module.
 * All key operations happen strictly in the browser — keys NEVER leave the client.
 */
import * as bip39 from "bip39";
import { HDKey } from "@scure/bip32";
import { sha256 } from "@noble/hashes/sha2.js";
import { ripemd160 } from "@noble/hashes/legacy.js";
import { hmac } from "@noble/hashes/hmac.js";
import { sha512 } from "@noble/hashes/sha2.js";
import { secp256k1 } from "@noble/curves/secp256k1.js";
import * as ed from "@noble/ed25519";
import { bech32, base58 } from "@scure/base";
import { keccak_256 } from "@noble/hashes/sha3.js";
import { CHAIN_REGISTRY, ChainConfig } from "./chainRegistry";

// ===== BIP39 Mnemonic Generation =====

export function generateMnemonic(wordCount: 12 | 24 = 12): string {
  const strength = wordCount === 24 ? 256 : 128;
  return bip39.generateMnemonic(strength);
}

export function validateMnemonic(mnemonic: string): boolean {
  return bip39.validateMnemonic(mnemonic);
}

// ===== AES-256-GCM Encryption with PBKDF2 =====

const PBKDF2_ITERATIONS = 200_000;
const SALT_LENGTH = 16;
const IV_LENGTH = 12;

async function deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt.buffer as ArrayBuffer,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptMnemonic(mnemonic: string, password: string): Promise<string> {
  const encoder = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const key = await deriveKey(password, salt);

  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoder.encode(mnemonic)
  );

  const combined = new Uint8Array(salt.length + iv.length + new Uint8Array(ciphertext).length);
  combined.set(salt, 0);
  combined.set(iv, salt.length);
  combined.set(new Uint8Array(ciphertext), salt.length + iv.length);

  // Convert to base64 safely
  let binary = "";
  for (let i = 0; i < combined.length; i++) {
    binary += String.fromCharCode(combined[i]);
  }
  return btoa(binary);
}

export async function decryptMnemonic(encryptedData: string, password: string): Promise<string> {
  const combined = Uint8Array.from(atob(encryptedData), c => c.charCodeAt(0));
  const salt = combined.slice(0, SALT_LENGTH);
  const iv = combined.slice(SALT_LENGTH, SALT_LENGTH + IV_LENGTH);
  const ciphertext = combined.slice(SALT_LENGTH + IV_LENGTH);

  const key = await deriveKey(password, salt);

  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    ciphertext
  );

  return new TextDecoder().decode(decrypted);
}

// ===== localStorage Wallet Storage =====

const WALLET_STORAGE_KEY = "nexor_encrypted_wallet";
const WALLET_NAME_KEY = "nexor_wallet_name";

export function saveEncryptedWallet(encrypted: string, name?: string): void {
  localStorage.setItem(WALLET_STORAGE_KEY, encrypted);
  if (name) localStorage.setItem(WALLET_NAME_KEY, name);
}

export function getEncryptedWallet(): string | null {
  return localStorage.getItem(WALLET_STORAGE_KEY);
}

export function getWalletName(): string | null {
  return localStorage.getItem(WALLET_NAME_KEY);
}

export function clearWallet(): void {
  localStorage.removeItem(WALLET_STORAGE_KEY);
  localStorage.removeItem(WALLET_NAME_KEY);
}

export function hasStoredWallet(): boolean {
  return localStorage.getItem(WALLET_STORAGE_KEY) !== null;
}

// ===== Multi-Chain Address Derivation =====

export interface DerivedAddress {
  chain: ChainConfig;
  address: string;
  path: string;
}

export async function deriveAddresses(mnemonic: string): Promise<DerivedAddress[]> {
  const seed = await bip39.mnemonicToSeed(mnemonic);
  const masterKey = HDKey.fromMasterSeed(seed);
  const addresses: DerivedAddress[] = [];

  for (const chain of CHAIN_REGISTRY) {
    try {
      const address = await deriveAddressForChain(masterKey, chain, new Uint8Array(seed));
      addresses.push({ chain, address, path: chain.derivationPath });
    } catch (e) {
      console.warn(`Failed to derive address for ${chain.name}:`, e);
      addresses.push({ chain, address: "Derivation error", path: chain.derivationPath });
    }
  }

  return addresses;
}

async function deriveAddressForChain(masterKey: HDKey, chain: ChainConfig, seed: Uint8Array): Promise<string> {
  switch (chain.type) {
    case "evm":
      return deriveEVMAddress(masterKey, chain.derivationPath);
    case "bitcoin":
      return deriveBitcoinAddress(masterKey, chain);
    case "solana":
      return await deriveSolanaAddress(seed);
    case "cosmos":
      return deriveCosmosAddress(masterKey, chain.derivationPath);
    case "tron":
      return deriveTronAddress(masterKey, chain.derivationPath);
    default:
      return "Unsupported chain type";
  }
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join("");
}

function deriveEVMAddress(masterKey: HDKey, path: string): string {
  const child = masterKey.derive(path);
  if (!child.publicKey) throw new Error("No public key derived");

  // Decompress the public key using Point
  const pubHex = bytesToHex(child.publicKey);
  const point = secp256k1.Point.fromHex(pubHex);
  const uncompressed = point.toBytes(false);
  // Remove the 04 prefix, take x,y coordinates
  const pubBytes = uncompressed.slice(1);
  // keccak256 hash
  const hash = keccak_256(pubBytes);
  // Take last 20 bytes
  const addressBytes = hash.slice(-20);
  return "0x" + bytesToHex(addressBytes);
}

function deriveBitcoinAddress(masterKey: HDKey, chain: ChainConfig): string {
  const child = masterKey.derive(chain.derivationPath);
  if (!child.publicKey) throw new Error("No public key derived");

  // P2WPKH: HASH160 of compressed pubkey, then bech32 encode
  const hash160 = ripemd160(sha256(child.publicKey));
  const words = bech32.toWords(hash160);

  if (chain.id === "btc") {
    return bech32.encode("bc", [0, ...words]);
  } else {
    return bech32.encode("ltc", [0, ...words]);
  }
}

async function deriveSolanaAddress(seed: Uint8Array): Promise<string> {
  // SLIP-0010 ed25519 derivation for Solana
  // Path: m/44'/501'/0'/0'
  let key = hmac(sha512, new TextEncoder().encode("ed25519 seed"), seed);
  const pathParts = [44, 501, 0, 0]; // all hardened

  for (const index of pathParts) {
    const indexBuf = new Uint8Array(4);
    new DataView(indexBuf.buffer).setUint32(0, (index | 0x80000000) >>> 0, false);
    const data = new Uint8Array(1 + 32 + 4);
    data[0] = 0;
    data.set(key.slice(0, 32), 1);
    data.set(indexBuf, 33);
    key = hmac(sha512, key.slice(32), data);
  }

  const privateKey = key.slice(0, 32);
  const pubKey = await ed.getPublicKeyAsync(privateKey);
  return base58.encode(pubKey);
}

function deriveCosmosAddress(masterKey: HDKey, path: string): string {
  const child = masterKey.derive(path);
  if (!child.publicKey) throw new Error("No public key derived");

  // Cosmos: bech32("cosmos", RIPEMD160(SHA256(compressed_pubkey)))
  const hash160 = ripemd160(sha256(child.publicKey));
  const words = bech32.toWords(hash160);
  return bech32.encode("cosmos", words);
}

function deriveTronAddress(masterKey: HDKey, path: string): string {
  const child = masterKey.derive(path);
  if (!child.publicKey) throw new Error("No public key derived");

  // TRON: same as ETH but with Base58Check (0x41 prefix)
  const pubHex = bytesToHex(child.publicKey);
  const point = secp256k1.Point.fromHex(pubHex);
  const uncompressed = point.toBytes(false);
  const pubBytes = uncompressed.slice(1);
  const hash = keccak_256(pubBytes);
  const addressHex = hash.slice(-20);

  // 0x41 + 20 address bytes
  const addressBytes = new Uint8Array(21);
  addressBytes[0] = 0x41;
  addressBytes.set(addressHex, 1);

  // Double SHA256 for checksum
  const checksum = sha256(sha256(addressBytes)).slice(0, 4);
  const fullBytes = new Uint8Array(25);
  fullBytes.set(addressBytes);
  fullBytes.set(checksum, 21);

  return base58.encode(fullBytes);
}
