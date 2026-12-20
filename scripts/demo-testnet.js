const fs = require('node:fs');
const path = require('node:path');
const { Keypair } = require('@stellar/stellar-sdk');
const {
  accountBalance,
  claimMilestone,
  createMilestoneEscrow,
  fundTestnetAccount,
  splitPayout,
} = require('../src/stellar');

async function main() {
  const payer = Keypair.random();
  const freelancer = Keypair.random();
  const designer = Keypair.random();
  const reviewer = Keypair.random();
  const accounts = { payer, freelancer, designer, reviewer };

  for (const keypair of Object.values(accounts)) {
    await fundTestnetAccount(keypair.publicKey());
  }

  const invoice = {
    client: 'OrbitSplit demo client',
    freelancer: 'OrbitSplit demo freelancer',
    milestone: 'Landing page and Stellar payment receipt',
    amountXlm: '25',
    dueAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  };

  const escrow = await createMilestoneEscrow({
    payer,
    freelancerPublicKey: freelancer.publicKey(),
    amountXlm: '25',
    invoice,
    refundAfterEpochSeconds: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
  });
  const claim = await claimMilestone({
    freelancer,
    claimableBalanceId: escrow.claimableBalanceId,
  });
  const split = await splitPayout({
    payer,
    totalXlm: '10',
    invoice: { ...invoice, milestone: 'Team split payout', amountXlm: '10' },
    recipients: [
      { name: 'Freelancer', publicKey: freelancer.publicKey(), percent: 60 },
      { name: 'Designer', publicKey: designer.publicKey(), percent: 25 },
      { name: 'Reviewer', publicKey: reviewer.publicKey(), percent: 15 },
    ],
  });

  const proof = {
    network: 'Stellar testnet',
    generatedAt: new Date().toISOString(),
    accounts: Object.fromEntries(Object.entries(accounts).map(([name, keypair]) => [name, keypair.publicKey()])),
    invoice,
    escrow,
    claim,
    split,
    finalBalancesXlm: {
      payer: await accountBalance(payer.publicKey()),
      freelancer: await accountBalance(freelancer.publicKey()),
      designer: await accountBalance(designer.publicKey()),
      reviewer: await accountBalance(reviewer.publicKey()),
    },
    explorer: {
      escrow: `https://stellar.expert/explorer/testnet/tx/${escrow.transactionHash}`,
      claim: `https://stellar.expert/explorer/testnet/tx/${claim.transactionHash}`,
      split: `https://stellar.expert/explorer/testnet/tx/${split.transactionHash}`,
    },
  };

  const output = path.join(__dirname, '..', 'public', 'proof.json');
  fs.writeFileSync(output, `${JSON.stringify(proof, null, 2)}\n`);
  console.log(JSON.stringify(proof, null, 2));
}

main().catch((error) => {
  console.error(error.response?.data || error);
  process.exit(1);
});
