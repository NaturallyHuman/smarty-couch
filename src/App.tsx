import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { AmbientBackdrop } from "@/components/AmbientBackdrop";
import Home from "./pages/Home";
import RoundIntro from "./pages/RoundIntro";
import TopicRound from "./pages/TopicRound";
import TriviaCredits from "./pages/TriviaCredits";
import Question from "./pages/Question";
import Stats from "./pages/Stats";
import HighScore from "./pages/HighScore";
import TurnTransition from "./pages/TurnTransition";
import RoundTransition from "./pages/RoundTransition";
import GameOver from "./pages/GameOver";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

// Each screen eases in; the key restarts the entrance on every route change.
const Screen = ({ children }: { children: ReactNode }) => {
  const { pathname } = useLocation();
  return <div key={pathname} className="screen-enter">{children}</div>;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <AmbientBackdrop />
      <BrowserRouter>
        <Screen>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/round-intro" element={<RoundIntro />} />
          <Route path="/topic" element={<TopicRound />} />
          <Route path="/credits" element={<TriviaCredits />} />
          <Route path="/question" element={<Question />} />
          <Route path="/round-transition" element={<RoundTransition />} />
          <Route path="/turn-transition" element={<TurnTransition />} />
          <Route path="/game-over" element={<GameOver />} />
          <Route path="/stats" element={<Stats />} />
          <Route path="/highscore" element={<HighScore />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        </Screen>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
