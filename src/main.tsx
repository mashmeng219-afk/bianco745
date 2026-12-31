import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { FirebaseAuthProvider } from './firebase/authContext';
import './index.css';

if (typeof document !== 'undefined') {
  const syncTabVisibility = () => {
    document.body.classList.toggle('tab-hidden', document.hidden);
  };
  document.addEventListener('visibilitychange', syncTabVisibility);
  syncTabVisibility();
}

createRoot(document.getElementById('root')!).render(
  <FirebaseAuthProvider>
    <App />
  </FirebaseAuthProvider>
);
