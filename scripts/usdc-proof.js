import { writeFile } from 'node:fs/promises';
import {
  Asset, Claimant, Horizon, Keypair, Memo, Networks, Operation, TransactionBuilder,
  getClaimableBalanceIdFromResult, xdr,
} from '@stellar/stellar-sdk';
import { USDC_TESTNET_ISSUER, canonicalInvoice, sha256Hex, splitAmount } from '../public/core.js';

const server = new Horizon.Server('https://horizon-testnet.stellar.org');
const usdc = new Asset('USDC', USDC_TESTNET_ISSUER);
const client = Keypair.random();
const freelancer = Keypair.random();
const designer = Keypair.random();
const reviewer = Keypair.random();
const accounts = { client, freelancer, designer, reviewer };

async function fund(keypair) {
  const response = await fetch(`https://friendbot.stellar.org/?addr=${keypair.publicKey()}`);
  if (!response.ok) throw new Error(`Friendbot HTTP ${response.status}`);
}

async function submit(source, operations, memoHash = '') {
  const account = await server.loadAccount(source.publicKey());
  const builder = new TransactionBuilder(account, { fee: '1000', networkPassphrase: Networks.TESTNET });
  operations.forEach((operation) => builder.addOperation(operation));
  if (memoHash) builder.addMemo(Memo.hash(memoHash));
  const transaction = builder.setTimeout(180).build();
  transaction.sign(source);
  return server.submitTransaction(transaction);
}

for (const keypair of Object.values(accounts)) await fund(keypair);

const trustlines = {};
for (const [name, keypair] of Object.entries(accounts)) {
  const result = await submit(keypair, [Operation.changeTrust({ asset: usdc })]);
  trustlines[name] = { hash: result.hash, ledger: result.ledger };
}

let acquisition = null;
try {
  const result = await submit(client, [
    Operation.pathPaymentStrictReceive({
      sendAsset: Asset.native(),
      sendMax: '500',
      destination: client.publicKey(),
      destAsset: usdc,
      destAmount: '5',
      path: [],
    }),
  ]);
  acquisition = { method: 'DEX path payment XLM to Circle testnet USDC', hash: result.hash, ledger: result.ledger };
} catch (error) {
  acquisition = {
    method: 'DEX path payment attempted',
    error: error?.response?.data?.extras?.result_codes || error.message,
  };
}

const clientAccount = await server.loadAccount(client.publicKey());
const usdcBalance = clientAccount.balances.find(
  (balance) => balance.asset_code === 'USDC' && balance.asset_issuer === USDC_TESTNET_ISSUER,
)?.balance || '0';

const proof = {
  generatedAt: new Date().toISOString(),
  network: 'Stellar testnet',
  asset: { code: 'USDC', issuer: USDC_TESTNET_ISSUER },
  accounts: Object.fromEntries(Object.entries(accounts).map(([name, kp]) => [name, kp.publicKey()])),
  trustlines,
  acquisition,
  clientUsdcBalanceAfterAcquisition: usdcBalance,
  explorer: {
    usdcTrustline: `https://stellar.expert/explorer/testnet/tx/${trustlines.client.hash}`,
  },
};

if (Number(usdcBalance) >= 5) {
  const refundEpoch = Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60;
  const invoice = {
    client: client.publicKey(), freelancer: freelancer.publicKey(),
    milestone: 'USDC landing page delivery', amount: '5', asset: 'USDC',
    dueAt: new Date(refundEpoch * 1000).toISOString(),
  };
  const hash = await sha256Hex(canonicalInvoice(invoice));
  const escrow = await submit(client, [
    Operation.createClaimableBalance({
      asset: usdc,
      amount: '5',
      claimants: [
        new Claimant(freelancer.publicKey(), Claimant.predicateUnconditional()),
        new Claimant(client.publicKey(), Claimant.predicateNot(Claimant.predicateBeforeAbsoluteTime(String(refundEpoch)))),
      ],
    }),
  ], hash);
  const balanceId = getClaimableBalanceIdFromResult(xdr.TransactionResult.fromXDR(escrow.result_xdr, 'base64'), 0);
  const claim = await submit(freelancer, [Operation.claimClaimableBalance({ balanceId })]);
  const splits = splitAmount('5', [
    { name: 'Freelancer', percent: 60, publicKey: freelancer.publicKey() },
    { name: 'Designer', percent: 25, publicKey: designer.publicKey() },
    { name: 'Reviewer', percent: 15, publicKey: reviewer.publicKey() },
  ]);
  const split = await submit(freelancer, splits.map((item) => Operation.payment({
    destination: item.publicKey, asset: usdc, amount: item.amount,
  })), hash);
  proof.usdcFlow = {
    invoiceHash: hash,
    claimableBalanceId: balanceId,
    escrow: { hash: escrow.hash, ledger: escrow.ledger },
    claim: { hash: claim.hash, ledger: claim.ledger },
    split: { hash: split.hash, ledger: split.ledger, splits },
  };
  proof.explorer.usdcEscrow = `https://stellar.expert/explorer/testnet/tx/${escrow.hash}`;
  proof.explorer.usdcClaim = `https://stellar.expert/explorer/testnet/tx/${claim.hash}`;
  proof.explorer.usdcSplit = `https://stellar.expert/explorer/testnet/tx/${split.hash}`;
}

await writeFile(new URL('../public/usdc-proof.json', import.meta.url), `${JSON.stringify(proof, null, 2)}\n`);
console.log(JSON.stringify(proof, null, 2));
