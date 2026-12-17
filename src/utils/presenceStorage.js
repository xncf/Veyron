
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PRESENCE_FILE = path.join(__dirname, '../data/bot-presence.json');

export async function savePresence(presence) {
    await fs.mkdir(path.dirname(PRESENCE_FILE), { recursive: true });
    await fs.writeFile(
        PRESENCE_FILE,
        JSON.stringify(presence, null, 4),
        'utf8'
    );
}

export async function loadPresence() {
    try {
        const data = await fs.readFile(PRESENCE_FILE, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        if (error.code === 'ENOENT') return null;
        throw error;
    }
}
