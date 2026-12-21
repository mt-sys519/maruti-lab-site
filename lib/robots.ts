// Programs that open pages by themselves: search engines and AI collectors, uptime and speed
// checks, link previews. Google's inspection tool alone took two visitor numbers for every
// index request. They go by the name they give; one that poses as a browser still gets through.
// (CUBOT is a phone maker.)
const ROBOT = /bot|crawl|spider|slurp|google-|googleother|mediapartners|headless|lighthouse|pagespeed|facebookexternalhit|chatgpt-user|claude-user|perplexity|python|curl|wget|monitor/i;
export function isRobot(userAgent: string | null) {
  return !userAgent || ROBOT.test(userAgent.replace(/cubot/gi, ""));
}
