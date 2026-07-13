import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';

/**
 * [CONCEPT: Virtual DOM]
 * createRoot() hands React a single real DOM node (#root). From here on,
 * React never touches the real DOM directly based on your code — your
 * components return lightweight JS objects (React elements, the "Virtual
 * DOM"), and React compares the new tree against the previous one
 * (reconciliation) to compute the *minimal* set of real DOM mutations.
 *
 * NOTE: We deliberately do NOT wrap the app in <React.StrictMode>.
 * StrictMode intentionally double-invokes render functions in development
 * to surface impure renders, which would make every render counter in this
 * lab show 2x values and confuse the lesson. In a real app, keep StrictMode on.
 */
createRoot(document.getElementById('root')).render(<App />);
