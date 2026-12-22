// The library's "partial" output is finished here in the browser; an app's build does it ahead of time
import '@angular/compiler';

import { provideZoneChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

import { App } from './App';

/** `?zone`: as an app that still uses zone.js. Angular 21 and later go without by default */
const zone = new URLSearchParams(location.search).has('zone');
if (zone) await import('zone.js');
await bootstrapApplication(App, { providers: zone ? [provideZoneChangeDetection()] : [] });
