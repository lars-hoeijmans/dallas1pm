// All the site's words and pictures. Text in [square brackets] is still to be filled in.

export const crestAlt = 'Dallas 1pm, Dutch Saxon Tribute. Come Crusader let the battle commence';
export const bandAlt = 'Dallas 1pm live on stage: singer, two guitarists, bassist and drummer';
export const disclaimer = 'Dallas 1pm is a tribute act and is not affiliated with Saxon.';
export const contact = ['[Contact name]', '[Phone number]', '[Email address]'];

export const bio = [
  { tab: 'The band', text: '[Who you are, where you are from and how long you have played together. Three or four sentences a booker can copy into an announcement.]' },
  { tab: 'Our mission', text: '[Why Saxon, which era of the catalogue you play and what sets this tribute apart.]' },
  { tab: 'Live energy', text: '[What an audience gets: set length, show elements and the kind of stage it suits.]' },
];

export const members = [
  { img: '/images/member-vocals.jpg', name: 'Walter', role: 'Vocals', alt: 'Walter, the singer with long hair and a patched denim vest, singing into a microphone' },
  { img: '/images/member-guitar-1.jpg', name: 'Abel', role: 'Guitar', alt: 'Guitarist in a skull T-shirt playing a black electric guitar' },
  { img: '/images/member-guitar-2.jpg', name: 'Do', role: 'Guitar', alt: 'Guitarist with dark curly hair playing a white electric guitar' },
  { img: '/images/member-bass.jpg', name: 'Marcel', role: 'Bass', alt: 'Bassist playing a sunburst bass in front of the Dallas 1pm banner' },
  { img: '/images/member-drums.jpg', name: 'Tom', role: 'Drums', alt: 'Long-haired drummer behind the kit' },
];

export const video = { title: '[Live video title]', venue: '[Venue, year]', seconds: 214 };

export const tracks = [1, 2, 3, 4].map((n) => ({ title: `[Track title ${n}]`, length: '[0:00]' }));
export const trackSeconds = 190;

export const reviews = [
  { quote: '[Quote from a venue owner or booker]', name: '[Name]', from: '[Venue, city]' },
  { quote: '[Quote from a festival organiser]', name: '[Name]', from: '[Festival, year]' },
  { quote: '[Quote from the press]', name: '[Name]', from: '[Publication, date]' },
];

export const downloadTabs = ['Branding', 'Music', 'Technical'];
export const downloads = {
  logo: { href: '/downloads/dallas-1pm-logo-full.png', file: 'dallas-1pm-logo-full.png' },
  wordmark: { href: '/downloads/dallas-1pm-wordmark.png', file: 'dallas-1pm-wordmark.png' },
  photo: { href: '/downloads/dallas-1pm-press-photo.jpg', file: 'dallas-1pm-press-photo.jpg' },
};
export const musicFiles = [
  { title: 'Demo tracks', about: 'For radio and promotion' },
  { title: 'Poster & promo text', about: 'For your event page' },
];
export const techFiles = [
  { title: 'Technical rider', about: 'Sound, light and backline' },
  { title: 'Stage plan', about: 'Positions, power, monitors' },
];

export const eventKinds = ['Club', 'Festival', 'Theatre', 'Private event'];
