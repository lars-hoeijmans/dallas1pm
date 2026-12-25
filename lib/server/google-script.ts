// What runs in the band's Google account, as a web app in Google Apps Script. The panel shows this text with the
// key filled in. It can send mail and keep calendars, and asks for nothing else: it cannot read the mailbox.
// Raise VERSION together with `scriptVersion` when the site needs a newer one.
export const scriptVersion = 1;

export const scriptFor = (key: string) => String.raw`// Dallas 1pm: sends the site's emails and keeps the gig calendar.
// Keep this to yourself: whoever has the key below can send mail from this account.
const KEY = '${key}';
const VERSION = ${scriptVersion};
const ZONE = 'Europe/Amsterdam';

function doGet() { return ContentService.createTextOutput('This works. Paste the address of this page in the Dallas 1pm panel.'); }

function doPost(e) {
  let out;
  try {
    const q = JSON.parse(e.postData.contents);
    const run = { hello, mail, gigs }[q.action];
    out = q.key !== KEY ? { error: 'key' } : run ? Object.assign({ ok: true }, run(q)) : { error: 'old' };
  } catch (err) {
    out = { error: 'failed', detail: String((err && err.message) || err).slice(0, 300) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function hello() {
  return locked(() => {
    const id = theCalendar().getId();
    PropertiesService.getScriptProperties().deleteProperty('rev');
    return { version: VERSION, email: Session.getEffectiveUser().getEmail(), calendar: id };
  });
}

function mail(q) {
  if (MailApp.getRemainingDailyQuota() < q.to.length) return { ok: false, error: 'quota' };
  const m = { to: q.to.join(','), subject: q.subject, body: q.text, name: 'Dallas 1pm' };
  if (q.replyTo) m.replyTo = q.replyTo;
  MailApp.sendEmail(m);
  return {};
}

// Makes the calendar match the list from the site. Events someone added by hand are left alone.
function gigs(q) {
  return locked(() => {
    const props = PropertiesService.getScriptProperties();
    const cal = theCalendar();
    if (q.rev <= Number(props.getProperty('rev') || 0)) return { calendar: cal.getId(), old: true };
    const want = new Map(q.gigs.map((g) => [g.id, g]));
    const from = moment(q.today + ' 00:00');
    cal.getEvents(from, moment(q.until + ' 00:00')).forEach((ev) => {
      const id = ev.getTag('gig');
      if (!id) return;
      const g = want.get(id);
      if (g) {
        want.delete(id);
        if (ev.getTag('was') !== g.mark) put(cal, ev, g);
      } else if (ev.isAllDayEvent() ? ev.getAllDayStartDate() >= date(q.today) : ev.getStartTime() >= from) ev.deleteEvent();
    });
    want.forEach((g) => put(cal, null, g));
    props.setProperty('rev', String(q.rev));
    return { calendar: cal.getId() };
  });
}

function put(cal, ev, g) {
  if (g.start) {
    if (ev) ev.setTime(moment(g.start), moment(g.end)); else ev = cal.createEvent(g.title, moment(g.start), moment(g.end));
  } else if (ev) ev.setAllDayDate(date(g.day)); else ev = cal.createAllDayEvent(g.title, date(g.day));
  ev.setTag('gig', g.id);
  ev.setTitle(g.title);
  ev.setLocation(g.place);
  ev.setDescription(g.about);
  ev.setTag('was', g.mark);
}

function theCalendar() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('calendar');
  const known = id && CalendarApp.getCalendarById(id);
  if (known) return known;
  const made = CalendarApp.createCalendar('Dallas 1pm gigs', { timeZone: ZONE });
  props.setProperty('calendar', made.getId());
  return made;
}

function locked(run) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return run(); } finally { lock.releaseLock(); }
}

function moment(text) { return Utilities.parseDate(text, ZONE, 'yyyy-MM-dd HH:mm'); }
// Whole days are read in the script's own time zone, so they are made in it too.
function date(day) { const p = day.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
`;
