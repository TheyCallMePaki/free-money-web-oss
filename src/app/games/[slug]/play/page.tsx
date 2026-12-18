import { GamePlayRoute } from "../GamePlayRoute";

type GamePlayPageProps = {
  params: Promise<{
    slug: string;
  }>;
  searchParams?: Promise<{
    sessionId?: string;
  }>;
};

export default async function GamePlayPage({ params, searchParams }: GamePlayPageProps) {
  const { slug } = await params;
  const query = (await searchParams) ?? {};

  return <GamePlayRoute sessionId={query.sessionId} slug={slug} />;
}
