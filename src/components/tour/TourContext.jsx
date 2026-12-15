import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/AuthContext";
import { can, isAdmin } from "@/lib/permissions";
import { TOUR_STEPS } from "@/components/tour/steps";
import { MOBILE_TOUR_STEPS } from "@/components/tour/steps-mobile";
import TourOverlay from "@/components/tour/TourOverlay";

const TourContext = createContext(null);

const setRail = (open) => {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("pressledger:rail", { detail: open }));
};

// Kept on the device, per person: a first-time user gets the tour once by itself.
const seenKey = (id) => `pressledger:tour-seen:${id}`;

export function TourProvider({ children }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [steps, setSteps] = useState([]);
  const [index, setIndex] = useState(-1);
  const autoStarted = useRef(false);
  // A phone gets its own walk: the bottom bar instead of the menu rail.
  // null until the screen size is known, so the tour never starts with the
  // wrong list in hand.
  const [compact, setCompact] = useState(null);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const query = window.matchMedia("(min-width: 1024px)");
    const sync = () => setCompact(!query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  // Steps a person cannot reach are dropped, so the tour never points at a
  // screen they are not allowed to open.
  const available = useMemo(
    () =>
      (compact ? MOBILE_TOUR_STEPS : TOUR_STEPS).filter((step) => {
        // Before the session resolves, keep every step: each screen still gates itself.
        if (!user) return true;
        if (step.adminOnly && !isAdmin(user)) return false;
        if (step.staffOnly && isAdmin(user)) return false;
        return !step.grant || can(user, step.grant);
      }),
    [user, compact],
  );

  const markSeen = useCallback(() => {
    if (typeof window === "undefined" || !user?.id) return;
    try {
      window.localStorage.setItem(seenKey(user.id), "1");
    } catch {
      // A browser that blocks storage simply gets the tour again next time.
    }
  }, [user?.id]);

  const start = useCallback(() => {
    markSeen();
    setSteps(available);
    setIndex(0);
  }, [available, markSeen]);

  const stop = useCallback(() => {
    markSeen();
    setIndex(-1);
    setRail(false);
  }, [markSeen]);

  const next = useCallback(() => {
    if (index + 1 >= steps.length) stop();
    else setIndex(index + 1);
  }, [index, steps.length, stop]);

  const back = useCallback(() => setIndex(index <= 0 ? 0 : index - 1), [index]);

  // A brand new person is walked through the app without asking for it.
  useEffect(() => {
    if (autoStarted.current || !user?.id || index >= 0 || compact === null) return;
    try {
      if (window.localStorage.getItem(seenKey(user.id))) return;
    } catch {
      return;
    }
    autoStarted.current = true;
    const timer = window.setTimeout(() => {
      markSeen();
      setSteps(available);
      setIndex(0);
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [user?.id, available, index, markSeen]);

  // Walking the tour moves through the real routes.
  useEffect(() => {
    if (index < 0) return;
    const step = steps[index];
    if (step?.route) navigate({ to: step.route });
  }, [index, steps, navigate]);

  const step = index >= 0 ? steps[index] : null;

  const value = useMemo(() => ({ active: Boolean(step), start, stop }), [step, start, stop]);

  return (
    <TourContext.Provider value={value}>
      {children}
      {step && (
        <TourOverlay step={step} index={index} total={steps.length} onNext={next} onBack={back} onStop={stop} />
      )}
    </TourContext.Provider>
  );
}

export function useTour() {
  return useContext(TourContext) || { active: false, start: () => {}, stop: () => {} };
}