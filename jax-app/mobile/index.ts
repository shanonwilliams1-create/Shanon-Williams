// Startup is wrapped so that any failure shows an error screen with the
// message instead of the app closing instantly (release builds exit on an
// uncaught JS error with no visible message).
import { createElement, type ComponentType } from 'react';
import { registerRootComponent } from 'expo';
import { ErrorScreen, installGlobalErrorHandler } from './src/ErrorScreen';

installGlobalErrorHandler();

let Root: ComponentType;
try {
  // Define the background task before anything else so headless launches find it.
  require('./src/backgroundTask');
  Root = require('./App').default;
} catch (err) {
  Root = () => createElement(ErrorScreen, { error: err, where: 'startup' });
}

registerRootComponent(Root);
