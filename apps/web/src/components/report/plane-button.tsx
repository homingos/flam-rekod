'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { planeIssue } from '@/app/(dash)/actions';
import { Button } from '@/components/ui/button';

/** Plane's mark, from makeplane/plane packages/blocks/src/icons/brand/plane-logo.tsx. */
function PlaneLogo() {
  return (
    <svg viewBox="0 0 85 52" fill="currentColor" aria-hidden className="h-3 w-auto">
      <path d="M44.3223 2.9264C44.3223 0.754665 46.6083 -0.65811 48.5508 0.313121L80.4551 16.2653C82.9294 17.5024 84.4922 20.0321 84.4922 22.7985V48.2487C84.4922 50.4204 82.2071 51.833 80.2646 50.8619L62.3281 41.8932V22.7975C62.3281 20.0311 60.7653 17.5015 58.291 16.2643L44.3223 9.27992V2.9264ZM0 2.92543C8.01645e-05 0.753753 2.28609 -0.659069 4.22852 0.312144L22.1582 9.27699V28.3766C22.1582 31.1428 23.7213 33.6716 26.1953 34.9088L40.1699 41.8952V48.2487C40.1697 50.4202 37.8847 51.832 35.9424 50.861L4.03711 34.9088C1.56305 33.6716 0 31.1428 0 28.3766V2.92543ZM22.1582 2.92543C22.1583 0.753753 24.4443 -0.659069 26.3867 0.312144L44.3223 9.27992V28.3776C44.3223 31.1439 45.8861 33.6727 48.3604 34.9098L62.3281 41.8932V48.2487C62.3279 50.4202 60.0429 51.832 58.1006 50.861L40.1699 41.8952V22.7975C40.1699 20.0311 38.6071 17.5015 36.1328 16.2643L22.1582 9.27699V2.92543Z" />
    </svg>
  );
}

/** Files the rekod in Plane once; after that it opens the stored ticket, which
 *  the server checks first and files again if it was deleted in Plane. */
export function PlaneButton({ id, planeUrl }: { id: string; planeUrl: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function file() {
    setBusy(true);
    setErr(null);
    // Opened before the await: a popup opened after one is blocked.
    const tab = window.open('', '_blank');
    try {
      const r = await planeIssue(id);
      if ('url' in r) {
        if (tab) tab.location.href = r.url;
        router.refresh();
      } else {
        tab?.close();
        setErr(r.message);
      }
    } catch (e) {
      tab?.close();
      setErr(e instanceof Error ? e.message : String(e));
    }
    setBusy(false);
  }

  return (
    <>
      {err ? <span role="alert" className="text-sm text-error">{err}</span> : null}
      <Button variant="outline" size="lg" onClick={file} disabled={busy}>
        {busy ? <Loader2 className="animate-spin" /> : <PlaneLogo />} {planeUrl ? 'Open ticket' : 'Create ticket'}
      </Button>
    </>
  );
}
