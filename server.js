const express = require('express');
const path = require('node:path');

const app = express();
const port = Number(process.env.PORT || 4173);
app.use(express.static(path.join(__dirname, 'public')));
app.get('/health', (_request, response) => response.json({ ok: true, app: 'OrbitSplit' }));
app.listen(port, () => console.log(`OrbitSplit running at http://localhost:${port}`));
