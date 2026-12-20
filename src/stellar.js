const {
  Asset,
  Claimant,
  Horizon,
  Keypair,
  Memo,
  Networks,
  Operation,
  TransactionBuilder,
  getClaimableBalanceIdFromResult,
  xdr,
} = require('@stellar/stellar-sdk');
const { invoiceHash, splitAmount } = require('./core');

const HORIZON_URL = process.env.STELLAR_HORIZON_URL || 'https://horizon-testnet.stellar.org';
const FRIENDBOT_URL = process.env.STELLAR_FRIENDBOT_URL || 'https://friendbot.stellar.org';
const server = new Horizon.Server(HORIZON_URL);

async function fundTestnetAccount(publicKey) {
  const response = await fetch(`${FRIENDBOT_URL}/?addr=${encodeURIComponent(publicKey)}`);
  if (!response.ok) throw new Error(`Friendbot failed with HTTP ${response.status}`);
  return response.json();
}

async function submit(sourceKeypair, operations, memoHash) {
  const account = await server.loadAccount(sourceKeypair.publicKey());
  const builder = new TransactionBuilder(account, {
    fee: '1000',
    networkPassphrase: Networks.TESTNET,
  });
  operations.forEach((operation) => builder.addOperation(operation));
  if (memoHash) builder.addMemo(Memo.hash(memoHash));
  const transaction = builder.setTimeout(180).build();
  transaction.sign(sourceKeypair);
  let lastError;
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      return await server.submitTransaction(transaction);
    } catch (error) {
      lastError = error;
      if (error.response?.data?.extras?.result_codes?.transaction === 'tx_bad_seq') {
        return server.transactions().transaction(transaction.hash().toString('hex')).call();
      }
      if (attempt < 4) await new Promise((resolve) => setTimeout(resolve, attempt * 3000));
    }
  }
  throw lastError;
}

async function createMilestoneEscrow({ payer, freelancerPublicKey, amountXlm, invoice, refundAfterEpochSeconds }) {
  const hash = invoiceHash(invoice);
  const claimants = [
    new Claimant(freelancerPublicKey, Claimant.predicateUnconditional()),
    new Claimant(
      payer.publicKey(),
      Claimant.predicateNot(Claimant.predicateBeforeAbsoluteTime(String(refundAfterEpochSeconds))),
    ),
  ];
  const result = await submit(payer, [
    Operation.createClaimableBalance({
      asset: Asset.native(),
      amount: String(amountXlm),
      claimants,
    }),
  ], hash);
  return {
    invoiceHash: hash,
    claimableBalanceId: getClaimableBalanceIdFromResult(
      xdr.TransactionResult.fromXDR(result.result_xdr, 'base64'),
      0,
    ),
    transactionHash: result.hash,
    ledger: result.ledger,
  };
}

async function claimMilestone({ freelancer, claimableBalanceId }) {
  const result = await submit(freelancer, [
    Operation.claimClaimableBalance({ balanceId: claimableBalanceId }),
  ]);
  return { transactionHash: result.hash, ledger: result.ledger };
}

async function splitPayout({ payer, totalXlm, recipients, invoice }) {
  const splits = splitAmount(totalXlm, recipients);
  const result = await submit(
    payer,
    splits.map((item) => Operation.payment({
      destination: item.publicKey,
      asset: Asset.native(),
      amount: item.amountXlm,
    })),
    invoiceHash(invoice),
  );
  return { splits, transactionHash: result.hash, ledger: result.ledger };
}

async function accountBalance(publicKey) {
  const account = await server.loadAccount(publicKey);
  const native = account.balances.find((balance) => balance.asset_type === 'native');
  return native ? native.balance : '0';
}

module.exports = {
  HORIZON_URL,
  accountBalance,
  claimMilestone,
  createMilestoneEscrow,
  fundTestnetAccount,
  splitPayout,
};
