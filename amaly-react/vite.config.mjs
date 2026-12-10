import {defineConfig} from 'vite';
import backend from './backend.mjs';
export default defineConfig({plugins:[backend(import.meta.dirname)],server:{host:'127.0.0.1',fs:{deny:['**/.git/**','**/amaly-local-data/**','**/cles-api.txt','**/*.sqlite*','**/backend.mjs','**/openrouter.mjs','**/path-quizzes.mjs','**/teaching.mjs','**/help-requests.mjs','**/parent-workspace.mjs','**/library.mjs','**/media.mjs','**/vite.config.mjs']}}});
