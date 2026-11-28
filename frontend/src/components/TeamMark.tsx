"use client";

import Image from "next/image";
import { useState } from "react";

/** The adjacent club name or abbreviation remains available if MLB's mark is offline. */
export function TeamMark({ id, size = 22 }: { id?: number | undefined; size?: number }) {
  const [failed, setFailed] = useState<number>();
  if (!id || failed === id) return null;
  return <Image unoptimized src={`https://www.mlbstatic.com/team-logos/team-cap-on-dark/${id}.svg`}
    alt="" width={size} height={size} className="shrink-0 object-contain" onError={() => setFailed(id)} />;
}
