// Entry point: starts the app from app.ts and ends forgotten sessions in the background.
import { app } from "./app.js";
import { startAutoEnd } from "./lib/autoEnd.js";

const port = Number(process.env.PORT) || 4000;
app.listen(port, () => console.log(`API running on http://localhost:${port}`));
startAutoEnd();
