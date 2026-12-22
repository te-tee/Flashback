// The screens the accessibility check walks, shared by the sandbox's own "Check accessibility" button and the e2e
// test. Each is a sandbox address, plus the tab to press when the screen sits behind one.
export const A11Y_SCREENS = [
  { name: 'Start here', hash: '#/welcome' },
  { name: 'TIX-61 panel', hash: '#/browse/TIX-61' },
  { name: 'TIX-63 panel', hash: '#/browse/TIX-63' },
  { name: 'TIX-62 panel', hash: '#/browse/TIX-62' },
  { name: 'CHG-12 change request', hash: '#/browse/CHG-12' },
  { name: 'INC-21 incident', hash: '#/browse/INC-21' },
  { name: 'INC-19 incident', hash: '#/browse/INC-19' },
  { name: 'Pull request check', hash: '#/pr' },
  { name: 'Ask Rovo', hash: '#/rovo' },
  { name: 'Claude Code pre-push', hash: '#/agent' },
  { name: 'Release Radar timeline', hash: '#/radar', tab: 'Timeline' },
  { name: 'Release Radar loop', hash: '#/radar', tab: 'Loop' },
  { name: 'Release Radar accuracy', hash: '#/radar', tab: 'Accuracy' },
  { name: 'Release Radar outcomes', hash: '#/radar', tab: 'Outcomes' },
  { name: 'Release sign-off', hash: '#/radar', tab: 'Sign-off' },
  { name: 'Fault lines (GitLab.com)', hash: '#/radar/gitlab' },
  { name: 'Dashboard gadget', hash: '#/dashboard' },
  { name: 'Check accessibility', hash: '#/a11y' },
];

/** The axe rule sets the check runs: WCAG 2.2 A and AA plus axe's best practices. */
export const A11Y_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
