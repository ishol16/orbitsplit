// Proof rendering is intentionally independent from the Freighter and
// Stellar SDK module imports in app.js. If a wallet extension or CDN module
// is slow or blocked, the public testnet proof still renders.
(function renderProof() {
  var status = document.querySelector('#proof-status');
  var links = document.querySelector('#proof-links');
  var json = document.querySelector('#proof-json');
  if (!status || !links || !json) return;

  var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  var timer = controller ? setTimeout(function () { controller.abort(); }, 8000) : null;

  fetch('proof.json', {
    cache: 'no-store',
    signal: controller ? controller.signal : undefined,
  })
    .then(function (response) {
      if (!response.ok) throw new Error('proof missing');
      return response.json();
    })
    .then(function (proof) {
      status.textContent = 'Generated ' + proof.generatedAt + ' on ' + proof.network +
        '. Escrow, claim, split, and USDC trustline transactions are verifiable below.';
      links.innerHTML = Object.entries(proof.explorer)
        .sort(function (a, b) { return a[0].localeCompare(b[0]); })
        .map(function (entry) {
          return '<a href="' + entry[1] + '" target="_blank" rel="noreferrer">' + entry[0] + ' transaction</a>';
        })
        .join('');
      json.textContent = JSON.stringify(proof, null, 2);
    })
    .catch(function () {
      // Static fallback links and JSON are already in index.html, so keep them.
      status.textContent += ' Showing the bundled proof snapshot.';
    })
    .finally(function () {
      if (timer) clearTimeout(timer);
    });
})();
