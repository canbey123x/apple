import os, { boot } from './os.js';
import phone from './apps/phone.js';
import safari from './apps/safari.js';
import messages from './apps/messages.js';
import music from './apps/music.js';
import calendar from './apps/calendar.js';
import photos from './apps/photos.js';
import camera from './apps/camera.js';
import clock from './apps/clock.js';
import weather from './apps/weather.js';
import maps from './apps/maps.js';
import notes from './apps/notes.js';
import settings from './apps/settings.js';
import reminders from './apps/reminders.js';
import calculator from './apps/calculator.js';
import contacts from './apps/contacts.js';
import memos from './apps/memos.js';
import cloud from './apps/cloud.js';
import facetime from './apps/facetime.js';
import findmy from './apps/findmy.js';

for (const app of [phone, safari, messages, music, calendar, photos, camera, clock, weather, maps, notes, settings, reminders, calculator, contacts, memos, cloud, facetime, findmy]) os.register(app);

// Safari içindeki geri/ileri gezinmeleri ana sayfayı terk etmesin diye bir koruma girdisi
history.replaceState({ elma: 0 }, '');
history.pushState({ elma: 1 }, '');
addEventListener('popstate', (e) => { if (!e.state || e.state.elma === 0) history.pushState({ elma: 1 }, ''); });

boot();
window.elmaOS = os;
