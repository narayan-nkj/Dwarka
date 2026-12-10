import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { loaderProgress } from './loader/progress';
import './styles/tokens.css';
import './styles/global.css';

loaderProgress.setStage('bundle', 1);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
