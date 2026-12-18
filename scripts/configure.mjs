import fs from 'node:fs';import crypto from 'node:crypto';
if(fs.existsSync('.env')){console.log('.env exists; preserved without changes.');process.exit(0)}
const hex=()=>crypto.randomBytes(32).toString('hex');fs.writeFileSync('.env',`POSTGRES_PASSWORD=${hex()}\nJWT_SECRET=${hex()}\nAPP_ENV=development\nDEMO_MODE=true\n`);console.log('Generated local .env. Do not share or commit it.');
