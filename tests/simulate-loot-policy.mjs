import { simulateBossRewards } from "./helpers/policy-simulation.mjs";
process.stdout.write(JSON.stringify(simulateBossRewards(), null, 2) + "\n");
