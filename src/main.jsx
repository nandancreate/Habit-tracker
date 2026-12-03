import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { Agentation } from 'agentation';
import './styles.css';
import './theme.css';
import './thought.css';
import './navigation.css';
import './settings.css';
import './auth.css';
import './profile-menu.css';
import './sidebar-motion.css';

createRoot(document.getElementById('root')).render(<React.StrictMode><App /><Agentation /></React.StrictMode>);
