import type { Metadata } from "next";
import { WarRoom } from "@/components/war-room/WarRoom";

export const metadata: Metadata = {
  title: "Diamond war room · StatSlugger",
};

export default async function WarRoomPage({ searchParams }: { searchParams: Promise<{ team?: string | string[] }> }) {
  const { team } = await searchParams;
  return <WarRoom team={typeof team === "string" ? team.toUpperCase() : "SEA"} />;
}
