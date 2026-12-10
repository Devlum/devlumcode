/**
 * Hybrid post-quantum envelope: ML-KEM-768 + X25519 -> HKDF-SHA256 -> AES-256-GCM.
 *
 * Same construction and wire format as `libs/contracts/src/pq-seal.ts` in devlum-ai (Testlab), so Devlum core can open
 * what the editor seals. It uses @noble/post-quantum instead of `node:crypto` because the editor runs on Bun/Node
 * versions without `crypto.encapsulate`. Keys and ciphertexts are raw bytes (noble), not SPKI DER, so they are NOT
 * interchangeable with the Testlab key format until the interop test in devlum-ai is added (see docs/devlum/fork.md).
 */
import { ml_kem768 } from "@noble/post-quantum/ml-kem.js"
import { x25519 } from "@noble/curves/ed25519.js"
import * as crypto from "node:crypto"

const INFO = Buffer.from("devlum-code-seal-v1")

export type SealPublicKey = { v: 1; mlkem: string; x25519: string }
export type SealPrivateKey = { v: 1; mlkem: string; x25519: string }
export type SealedBox = { v: 1; kem: string; epk: string; iv: string; ct: string }

const b64 = (data: Uint8Array) => Buffer.from(data).toString("base64")
const unb64 = (text: string) => new Uint8Array(Buffer.from(text, "base64"))

export function generateSealKeyPair() {
  const ml = ml_kem768.keygen()
  const x = x25519.keygen()
  return {
    publicKey: { v: 1, mlkem: b64(ml.publicKey), x25519: b64(x.publicKey) } satisfies SealPublicKey,
    privateKey: { v: 1, mlkem: b64(ml.secretKey), x25519: b64(x.secretKey) } satisfies SealPrivateKey,
  }
}

function deriveKey(kemShared: Uint8Array, dhShared: Uint8Array, kemCiphertext: Uint8Array, ephemeralPublic: Uint8Array) {
  const salt = crypto.createHash("sha256").update(kemCiphertext).update(ephemeralPublic).digest()
  return Buffer.from(crypto.hkdfSync("sha256", Buffer.concat([kemShared, dhShared]), salt, INFO, 32))
}

export function seal(plaintext: Uint8Array | string, publicKey: SealPublicKey, aad?: string): SealedBox {
  const { cipherText, sharedSecret } = ml_kem768.encapsulate(unb64(publicKey.mlkem))
  const eph = x25519.keygen()
  const dh = x25519.getSharedSecret(eph.secretKey, unb64(publicKey.x25519))
  const key = deriveKey(sharedSecret, dh, cipherText, eph.publicKey)
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv)
  if (aad) cipher.setAAD(Buffer.from(aad))
  const body = Buffer.concat([cipher.update(typeof plaintext === "string" ? Buffer.from(plaintext) : plaintext), cipher.final(), cipher.getAuthTag()])
  return { v: 1, kem: b64(cipherText), epk: b64(eph.publicKey), iv: b64(iv), ct: b64(body) }
}

export function open(box: SealedBox, privateKey: SealPrivateKey, aad?: string): Buffer {
  const kemCt = unb64(box.kem)
  const epk = unb64(box.epk)
  const ss = ml_kem768.decapsulate(kemCt, unb64(privateKey.mlkem))
  const dh = x25519.getSharedSecret(unb64(privateKey.x25519), epk)
  const key = deriveKey(ss, dh, kemCt, epk)
  const data = Buffer.from(unb64(box.ct))
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(unb64(box.iv)))
  if (aad) decipher.setAAD(Buffer.from(aad))
  decipher.setAuthTag(data.subarray(data.length - 16))
  return Buffer.concat([decipher.update(data.subarray(0, data.length - 16)), decipher.final()])
}
