export function price(value) {
  return Number(value) === 0
    ? 'Free'
    : '₹' + Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })
}

export function dateTime(value) {
  return new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
}

// The event API has no image field. Use the same cover on the list and detail pages.
export function cover(title) {
  if (/comedy|stand.up|laugh/i.test(title)) return '/comedy.jpg'
  if (/football|cricket|marathon|run\b|sport|match/i.test(title)) return '/sport.jpg'
  if (/conference|summit|talk|workshop|tech|meetup/i.test(title)) return '/talk.jpg'
  if (/rock|guitar|band|music/i.test(title)) return '/stage.jpg'
  if (/festival|night|dj\b|party/i.test(title)) return '/crowd.jpg'
  return '/lights.jpg'
}
