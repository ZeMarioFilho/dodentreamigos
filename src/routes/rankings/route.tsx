import { Outlet, createFileRoute } from "@tanstack/react-router";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { RankingsSidebar } from "@/components/layout/RankingsSidebar";

export const Route = createFileRoute("/rankings")({ component: RankingsLayout });

function RankingsLayout() {
  return (
    <div className="min-h-screen bg-coal flex flex-col">
      <Navbar />
      <main className="flex-grow pt-24 sm:pt-32 pb-24 px-4 overflow-x-clip">
        <div className="max-w-[92rem] mx-auto grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[14rem_minmax(0,1fr)] gap-8 items-start">
          <RankingsSidebar />
          <div className="min-w-0"><Outlet /></div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
