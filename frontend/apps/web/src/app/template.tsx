/**
 * Route template — every navigation re-mounts this wrapper, so the fade
 * plays once per route change without transforming fixed app controls.
 * Reduced-motion users get content immediately.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="animate-route-fade motion-reduce:animate-none">{children}</div>;
}
