import 'dotenv/config';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 3000);
const app = createApp();

app.listen(PORT, () => {
  console.log(`API Abarrotec escuchando en http://localhost:${PORT}`);
});
