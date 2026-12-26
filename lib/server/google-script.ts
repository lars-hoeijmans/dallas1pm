// What runs in the band's Google account, as a web app in Google Apps Script. The panel shows this text with the
// key filled in. It can send mail and keep calendars, and asks for nothing else: it cannot read the mailbox.
// Raise VERSION together with `scriptVersion` when the site needs a newer one.
export const scriptVersion = 2;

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
    const run = { hello, mail, gigs, calendars, find }[q.action];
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

// Makes the calendar match the list from the site. Events someone added by hand are left alone, until the panel
// says one is a gig: then that event is used, so there are never two.
function gigs(q) {
  return locked(() => {
    const props = PropertiesService.getScriptProperties();
    const cal = theCalendar();
    if (q.rev <= Number(props.getProperty('rev') || 0)) return { calendar: cal.getId(), old: true };
    const want = new Map(q.gigs.map((g) => [g.id, g]));
    const byHand = new Map();
    const from = moment(q.today + ' 00:00');
    cal.getEvents(from, moment(q.until + ' 00:00')).forEach((ev) => {
      const id = ev.getTag('gig');
      if (!id) { byHand.set(ev.getId(), ev); return; }
      const g = want.get(id);
      if (g) {
        want.delete(id);
        if (ev.getTag('was') !== g.mark) put(cal, ev, g);
      } else if (ev.isAllDayEvent() ? ev.getAllDayStartDate() >= date(q.today) : ev.getStartTime() >= from) ev.deleteEvent();
    });
    want.forEach((g) => put(cal, (g.event && byHand.get(g.event)) || null, g));
    props.setProperty('rev', String(q.rev));
    return { calendar: cal.getId() };
  });
}

// The calendars this account can see, to choose which ones the panel looks in.
function calendars() {
  return { calendars: CalendarApp.getAllCalendars().map((c) => ({ id: c.getId(), name: c.getName() })) };
}

// What is coming up in those calendars and did not come from the site. Repeating events are never a gig.
function find(q) {
  const events = [];
  const gone = [];
  let hidden = 0;
  q.calendars.forEach((id) => {
    const cal = CalendarApp.getCalendarById(id);
    if (!cal) { gone.push(id); return; }
    cal.getEvents(moment(q.today + ' 00:00'), moment(q.until + ' 00:00')).forEach((ev) => {
      try {
        if (events.length >= 500 || ev.isRecurringEvent() || ev.getTag('gig')) return;
        const whole = ev.isAllDayEvent();
        const say = (d) => Utilities.formatDate(d, whole ? Session.getScriptTimeZone() : ZONE, 'yyyy-MM-dd HH:mm');
        events.push({
          id: ev.getId(), calendar: id, title: ev.getTitle(), place: ev.getLocation(), about: String(ev.getDescription() || '').slice(0, 3000), whole,
          start: say(whole ? ev.getAllDayStartDate() : ev.getStartTime()), end: say(whole ? ev.getAllDayEndDate() : ev.getEndTime()),
        });
      } catch (err) { hidden += 1; }
    });
  });
  return { events, gone, hidden };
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
