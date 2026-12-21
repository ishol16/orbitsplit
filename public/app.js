import {
  Asset, Claimant, Horizon, Memo, Networks, Operation, StrKey, TransactionBuilder,
  getClaimableBalanceIdFromResult, xdr,
} from '@stellar/stellar-sdk';
import { getNetworkDetails, isConnected, requestAccess, signTransaction } from '@stellar/freighter-api';
import {
  HORIZON_URL, TESTNET_PASSPHRASE, assetConfig, canonicalInvoice, sha256Hex, splitAmount,
} from './core.js';

const server = new Horizon.Server(HORIZON_URL);
const $ = (selector) => document.querySelector(selector);
let walletAddress = '';

function show(selector, message) {
  $(selector).textContent = message;
}

function showTx(selector, label, result, extra = '') {
  const url = `https://stellar.expert/explorer/testnet/tx/${result.hash}`;
  $(selector).innerHTML = `${label} confirmed in ledger ${result.ledger}. ${extra} <a href="${url}" target="_blank" rel="noreferrer">View transaction</a><br><code>${result.hash}</code>`;
}

function stellarAsset(code) {
  const config = assetConfig(code);
  return config.native ? Asset.native() : new Asset(config.code, config.issuer);
}

async function connect() {
  const installed = await isConnected();
  if (installed.error || !installed.isConnected) throw new Error('Freighter is not installed or not active in this browser.');
  const access = await requestAccess();
  if (access.error || !access.address) throw new Error(access.error?.message || 'Freighter access was not granted.');
  const network = await getNetworkDetails();
  if (network.error) throw new Error(network.error.message || 'Could not read Freighter network.');
  if (network.networkPassphrase !== TESTNET_PASSPHRASE) {
    throw new Error(`Freighter is on ${network.network || 'another network'}. Switch Freighter to Testnet, then connect again.`);
  }
  walletAddress = access.address;
  show('#wallet-status', `Connected ${walletAddress} on Stellar testnet.`);
  return walletAddress;
}

async function requireWallet() {
  return walletAddress || connect();
}

async function signAndSubmit(operations, memoHash = '') {
  const address = await requireWallet();
  const account = await server.loadAccount(address);
  const builder = new TransactionBuilder(account, { fee: '1000', networkPassphrase: Networks.TESTNET });
  operations.forEach((operation) => builder.addOperation(operation));
  if (memoHash) builder.addMemo(Memo.hash(memoHash));
  const transaction = builder.setTimeout(180).build();
  const signed = await signTransaction(transaction.toXDR(), {
    networkPassphrase: Networks.TESTNET,
    address,
  });
  if (signed.error || !signed.signedTxXdr) throw new Error(signed.error?.message || 'Freighter did not sign the transaction.');
  if (signed.signerAddress && signed.signerAddress !== address) throw new Error('Freighter signer does not match the connected account.');
  const signedTransaction = TransactionBuilder.fromXDR(signed.signedTxXdr, Networks.TESTNET);
  return server.submitTransaction(signedTransaction);
}

async function run(button, output, action) {
  button.disabled = true;
  show(output, 'Waiting for Freighter and Horizon...');
  try {
    await action();
  } catch (error) {
    const codes = error?.response?.data?.extras?.result_codes;
    show(output, `Failed: ${codes ? JSON.stringify(codes) : error.message}`);
  } finally {
    button.disabled = false;
  }
}

$('#connect').addEventListener('click', (event) => run(event.currentTarget, '#wallet-status', async () => {
  await connect();
}));

$('#trustline').addEventListener('click', (event) => run(event.currentTarget, '#escrow-result', async () => {
  const result = await signAndSubmit([
    Operation.changeTrust({ asset: stellarAsset('USDC') }),
  ]);
  showTx('#escrow-result', 'USDC trustline', result);
}));

$('#create-escrow').addEventListener('click', (event) => run(event.currentTarget, '#escrow-result', async () => {
  const address = await requireWallet();
  const freelancer = $('#freelancer').value.trim();
  if (!StrKey.isValidEd25519PublicKey(freelancer)) throw new Error('Freelancer public key is not a valid Stellar G address.');
  const refundAt = $('#refund-at').value;
  const refundEpoch = Math.floor(new Date(refundAt).getTime() / 1000);
  if (!Number.isFinite(refundEpoch) || refundEpoch <= Math.floor(Date.now() / 1000)) {
    throw new Error('Refund time must be in the future.');
  }
  const asset = $('#asset').value;
  const amount = $('#amount').value;
  const invoice = {
    client: address,
    freelancer,
    milestone: $('#milestone').value,
    amount,
    asset,
    dueAt: new Date(refundAt).toISOString(),
  };
  const hash = await sha256Hex(canonicalInvoice(invoice));
  const result = await signAndSubmit([
    Operation.createClaimableBalance({
      asset: stellarAsset(asset),
      amount,
      claimants: [
        new Claimant(freelancer, Claimant.predicateUnconditional()),
        new Claimant(address, Claimant.predicateNot(Claimant.predicateBeforeAbsoluteTime(String(refundEpoch)))),
      ],
    }),
  ], hash);
  const balanceId = getClaimableBalanceIdFromResult(
    xdr.TransactionResult.fromXDR(result.result_xdr, 'base64'),
    0,
  );
  $('#balance-id').value = balanceId;
  showTx('#escrow-result', 'Escrow', result, `Claimable balance ID <code>${balanceId}</code>. Invoice hash <code>${hash}</code>.`);
}));

$('#claim').addEventListener('click', (event) => run(event.currentTarget, '#claim-result', async () => {
  const balanceId = $('#balance-id').value.trim();
  if (!/^[0-9a-f]{72}$/i.test(balanceId)) throw new Error('Claimable balance ID must be 72 hex characters.');
  const result = await signAndSubmit([
    Operation.claimClaimableBalance({ balanceId }),
  ]);
  showTx('#claim-result', 'Claim', result);
}));

const total = $('#total');
const percents = [...document.querySelectorAll('.percent')];
function renderSplit() {
  try {
    const splits = splitAmount(total.value, percents.map((input) => ({
      name: input.dataset.name,
      percent: Number(input.value),
    })));
    $('#result').innerHTML = splits
      .map((item) => `${item.name}: <strong>${item.amount} ${$('#asset').value}</strong>`)
      .join('<br>');
    return splits;
  } catch (error) {
    $('#result').textContent = error.message;
    return null;
  }
}
[total, ...percents, $('#asset')].forEach((input) => input.addEventListener('input', renderSplit));
renderSplit();

const refundInput = $('#refund-at');
refundInput.value = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16);

$('#split').addEventListener('click', (event) => run(event.currentTarget, '#split-result', async () => {
  const splits = renderSplit();
  if (!splits) throw new Error('Fix the split percents first.');
  const recipients = $('#recipients').value.split(/\s+/).map((value) => value.trim()).filter(Boolean);
  if (recipients.length !== splits.length) throw new Error(`Enter exactly ${splits.length} recipient public keys.`);
  recipients.forEach((key) => {
    if (!StrKey.isValidEd25519PublicKey(key)) throw new Error(`Invalid recipient public key: ${key}`);
  });
  const asset = $('#asset').value;
  const result = await signAndSubmit(splits.map((item, index) => Operation.payment({
    destination: recipients[index],
    asset: stellarAsset(asset),
    amount: item.amount,
  })));
  showTx('#split-result', 'Split payout', result);
}));

fetch('proof.json')
  .then((response) => {
    if (!response.ok) throw new Error('proof missing');
    return response.json();
  })
  .then((proof) => {
    $('#proof-status').textContent = `Generated ${proof.generatedAt} on ${proof.network}. Escrow, claim, split, and USDC trustline transactions are verifiable below.`;
    $('#proof-links').innerHTML = Object.entries(proof.explorer)
      .map(([name, url]) => `<a href="${url}" target="_blank" rel="noreferrer">${name} transaction</a>`)
      .join('');
    $('#proof-json').textContent = JSON.stringify(proof, null, 2);
  })
  .catch(() => {
    $('#proof-status').textContent = 'Proof file is not available in this build.';
  });
