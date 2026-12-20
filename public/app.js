const total = document.querySelector('#total');
const percents = [...document.querySelectorAll('.percent')];
const result = document.querySelector('#result');

function renderSplit() {
  const totalStroops = Math.round(Number(total.value) * 10000000);
  const percentTotal = percents.reduce((sum, input) => sum + Number(input.value), 0);
  if (percentTotal !== 100 || totalStroops <= 0) {
    result.textContent = 'Percents must total 100 and total XLM must be positive.';
    return;
  }
  let allocated = 0;
  result.innerHTML = percents.map((input, index) => {
    const stroops = index === percents.length - 1
      ? totalStroops - allocated
      : Math.floor(totalStroops * Number(input.value) / 100);
    allocated += stroops;
    return `${input.dataset.name}: <strong>${(stroops / 10000000).toFixed(7)} XLM</strong>`;
  }).join('<br>');
}

[total, ...percents].forEach((input) => input.addEventListener('input', renderSplit));
renderSplit();

fetch('proof.json')
  .then((response) => {
    if (!response.ok) throw new Error('proof missing');
    return response.json();
  })
  .then((proof) => {
    document.querySelector('#proof-status').textContent = `Generated ${proof.generatedAt} on ${proof.network}. Escrow, claim, and split transactions are verifiable below.`;
    document.querySelector('#proof-links').innerHTML = Object.entries(proof.explorer)
      .map(([name, url]) => `<a href="${url}" target="_blank" rel="noreferrer">${name} transaction</a>`)
      .join('');
    document.querySelector('#proof-json').textContent = JSON.stringify(proof, null, 2);
  })
  .catch(() => {
    document.querySelector('#proof-status').textContent = 'Run npm run demo:testnet to generate fresh testnet proof.';
  });
