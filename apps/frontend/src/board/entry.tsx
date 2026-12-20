import { createRoot } from 'react-dom/client';
import '../styles.css';
import { Board } from './Board.js';
const root = document.getElementById('root');
if (!root) throw Error('Missing root');
createRoot(root).render(<Board />);
