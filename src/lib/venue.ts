export const venueTime = { timeZone: 'Asia/Kolkata' };
export const time = (start: string) => new Date(start).toLocaleTimeString('en-US', {
  ...venueTime, hour: 'numeric', minute: '2-digit'
});
export const day = (start: string) => new Date(start).toLocaleDateString('en-GB', {
  ...venueTime, weekday: 'long', month: 'long', day: 'numeric'
});
