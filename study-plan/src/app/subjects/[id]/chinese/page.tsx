import { getFamilySession } from "@/server/family-session";
import { CHINESE_READING_PASSAGES } from "@/lib/chinese-reading";
import PathReader from "./path-reader";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { access, profile } = await getFamilySession();
  if (!access.allowed) return null;
  const { id } = await params;
  return (
    <PathReader
      base={"/subjects/" + encodeURIComponent(id) + "/chinese"}
      profile={profile.id}
      passages={CHINESE_READING_PASSAGES.map(
        ({ id, title, genre, difficulty, focus, body }) => ({
          id,
          title,
          genre,
          difficulty,
          focus,
          length: body.length,
        }),
      )}
    />
  );
}
