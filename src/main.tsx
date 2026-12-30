import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { FirebaseAuthProvider } from './firebase/authContext';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <FirebaseAuthProvider>
    <App />
  </FirebaseAuthProvider>
);
