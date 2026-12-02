
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { createClient } from "@/lib/supabase/client";

interface Team {
  id: string;
  name: string;
  created_at: string;
}

type GameStatus =
  | "waiting"
  | "starting"
  | "round1"
  | "round1_finished"
  | "round2"
  | "blitz"
  | "finished";

interface GameState {
  id: number;
  status: GameStatus;
  launch_at: string | null;
}

export default function AdminPage() {
  const router = useRouter();

  const [teams, setTeams] = useState<Team[]>([]);
  const [gameState, setGameState] = useState<GameState | null>(null);

  const [isChecking, setIsChecking] = useState(true);
  const [isLaunching, setIsLaunching] = useState(false);
  const [isTeamsExpanded, setIsTeamsExpanded] = useState(false);

  const [error, setError] = useState("");

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    async function loadAdminPanel() {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (!active) return;

      if (sessionError || !session) {
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", session.user.id)
        .single();

      if (!active) return;

      if (profileError || !profile || profile.role !== "admin") {
        router.replace("/lobby");
        return;
      }

      const [teamResult, gameResult] = await Promise.all([
        supabase
          .from("teams")
          .select("id, name, created_at")
          .order("created_at", { ascending: true }),

        supabase
          .from("game_state")
          .select("id, status, launch_at")
          .eq("id", 1)
          .single(),
      ]);

      if (!active) return;

      if (teamResult.error) {
        console.error("Teams loading error:", teamResult.error);
        setError("Не удалось загрузить список команд.");
      } else {
        setTeams(teamResult.data ?? []);
      }

      if (gameResult.error) {
        console.error("Game state loading error:", gameResult.error);
        setError("Не удалось загрузить состояние игры.");
      } else {
        setGameState(gameResult.data as GameState);
      }

      setIsChecking(false);
    }

    void loadAdminPanel();

    const channel = supabase
      .channel("admin-game-state")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "game_state",
          filter: "id=eq.1",
        },
        (payload) => {
          if (!active || !payload.new) return;
          setGameState(payload.new as GameState);
        }
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [router]);

  async function handleLaunchGame() {
    if (isLaunching || gameState?.status !== "waiting") return;

    setIsLaunching(true);
    setError("");

    const supabase = createClient();
    const launchAt = new Date(Date.now() + 3000).toISOString();

    const { data, error: launchError } = await supabase
      .from("game_state")
      .update({
        status: "starting",
        launch_at: launchAt,
      })
      .eq("id", 1)
      .eq("status", "waiting")
      .select("id, status, launch_at")
      .maybeSingle();

    if (launchError) {
      console.error("Game launch error:", launchError);
      setError("Не удалось запустить первый тур.");
      setIsLaunching(false);
      return;
    }

    if (!data) {
      setError("Первый тур уже запускается или его состояние изменилось.");
      setIsLaunching(false);
      return;
    }

    setGameState(data as GameState);
    setIsLaunching(false);
  }

  if (isChecking) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#020619] text-white">
        Проверка доступа...
      </main>
    );
  }

  const statusInfo: Record<
    GameStatus,
    { label: string; description: string; color: string; dot: string }
  > = {
    waiting: {
      label: "Ожидание",
      description: "Первый тур ожидает запуска администратором.",
      color: "text-[#39E875]",
      dot: "bg-[#39E875]",
    },
    starting: {
      label: "Запускается",
      description: "Запуск первого тура уже начат.",
      color: "text-[#55A4FE]",
      dot: "animate-pulse bg-[#55A4FE]",
    },
    round1: {
      label: "Первый тур идёт",
      description: "Участники выполняют задания первого тура.",
      color: "text-[#55A4FE]",
      dot: "animate-pulse bg-[#55A4FE]",
    },
    round1_finished: {
      label: "Первый тур завершён",
      description:
        "Время первого тура истекло. Можно переходить к отбору команд.",
      color: "text-[#39E875]",
      dot: "bg-[#39E875]",
    },
    round2: {
      label: "Второй тур идёт",
      description: "Сейчас проходит второй тур.",
      color: "text-[#55A4FE]",
      dot: "animate-pulse bg-[#55A4FE]",
    },
    blitz: {
      label: "Идёт блиц",
      description: "Команды проходят решающий блиц.",
      color: "text-[#55A4FE]",
      dot: "animate-pulse bg-[#55A4FE]",
    },
    finished: {
      label: "Игра завершена",
      description: "Все игровые этапы завершены.",
      color: "text-[#39E875]",
      dot: "bg-[#39E875]",
    },
  };

  const currentStatus = gameState
    ? statusInfo[gameState.status]
    : statusInfo.waiting;

  const canLaunchFirstRound = gameState?.status === "waiting";
  const isRound1Finished = gameState?.status === "round1_finished";

  return (
    <>
      <Header />

      <main className="relative min-h-[calc(100svh-76px)] overflow-hidden bg-[#000456] px-5 py-8 text-white sm:px-8">
        {/* Фоновые свечения */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,#123968_0%,#091E40_45%,#020619_100%)]" />

          <div className="absolute -left-32 top-[10%] h-80 w-80 animate-pulse rounded-full bg-[#123968]/25 blur-[100px]" />
          <div className="absolute right-[-100px] top-[25%] h-96 w-96 animate-pulse rounded-full bg-[#0B4C91]/30 blur-[110px]" />
          <div className="absolute left-[35%] top-[60%] h-80 w-80 animate-pulse rounded-full bg-[#0B2D65]/30 blur-[100px]" />
          <div className="absolute bottom-[-120px] right-[10%] h-96 w-96 animate-pulse rounded-full bg-[#123968]/25 blur-[110px]" />
          <div className="absolute bottom-[5%] left-[5%] h-72 w-72 animate-pulse rounded-full bg-[#123968]/25 blur-[100px]" />
        </div>

        <div className="relative z-10 mx-auto max-w-7xl">
          {/* Заголовок */}
          <div className="mb-7">
            <div className="mb-3 flex items-center gap-3">
              <span className="h-[2px] w-9 bg-[#55A4FE]" />

              <span className="text-xs font-black uppercase tracking-[0.3em] text-[#55A4FE]">
                ChipaGame / Administration
              </span>
            </div>

            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
              Панель администратора
            </h1>

            <p className="mt-2 text-sm text-white/45 sm:text-base">
              Управление игровым процессом и настройками.
            </p>
          </div>

          {/* Навигация */}
          <nav className="mb-7 flex flex-wrap items-center gap-2 border-b border-white/10 pb-4">
            <span className="rounded-lg bg-[#234C70] px-4 py-2 text-sm font-bold text-white shadow-md">
              Управление игрой
            </span>

            <Link
              href="/admin/teams"
              className="rounded-lg border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-semibold text-white/60 transition-colors hover:border-[#55A4FE]/30 hover:bg-[#55A4FE]/10 hover:text-white"
            >
              Управление командами
            </Link>

            <span className="cursor-not-allowed rounded-lg border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-semibold text-white/30">
              Настройка туров · Скоро
            </span>

            <Link
              href="/admin/devtools"
              className="rounded-lg border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-semibold text-white/60 transition-colors hover:border-[#55A4FE]/30 hover:bg-[#55A4FE]/10 hover:text-white"
            >
              DevTools
            </Link>
          </nav>

          {/* Блоки управления турами */}
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-5 md:grid-cols-2 xl:grid-cols-3">
            {/* Первый тур */}
            <section className="flex min-h-[560px] flex-col overflow-hidden rounded-2xl border border-[#5B9FE8]/20 bg-[#0A1B3B]/95 shadow-[0_12px_32px_rgba(0,12,35,0.24)]">
              <div className="flex min-h-[104px] items-center border-b border-white/[0.08] px-5 py-5 sm:px-6">
                <div className="flex w-full items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-black uppercase tracking-[0.25em] text-[#55A4FE]">
                      First round
                    </p>

                    <h2 className="mt-1 text-2xl font-black">
                      Первый тур
                    </h2>
                  </div>

                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#55A4FE]/30 bg-[#55A4FE]/[0.12] text-[#72B5FF] shadow-[0_4px_14px_rgba(0,132,255,0.12)] transition-colors hover:bg-[#55A4FE]/[0.18] sm:h-16 sm:w-16">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      className="h-8 w-8 sm:h-9 sm:w-9"
                    >
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </div>
                </div>
              </div>

              <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
                {/* Состояние первого тура */}
                <div className="rounded-2xl border border-[#55A4FE]/15 bg-[#10264B]/90 p-5">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/45">
                    Состояние игры
                  </p>

                  <div className="mt-3 flex items-center gap-3">
                    <span
                      className={`h-3 w-3 rounded-full ${currentStatus.dot}`}
                    />

                    <p className={`text-2xl font-black ${currentStatus.color}`}>
                      {currentStatus.label}
                    </p>
                  </div>

                  <p className="mt-2 text-sm text-white/50">
                    {currentStatus.description}
                  </p>
                </div>

                {/* Список команд */}
                <div className="overflow-hidden rounded-2xl border border-[#55A4FE]/15 bg-[#10264B]/75">
                  <button
                    type="button"
                    onClick={() => setIsTeamsExpanded(!isTeamsExpanded)}
                    className="flex w-full items-center justify-between px-5 py-4 text-left transition-colors hover:bg-[#55A4FE]/10"
                  >
                    <div>
                      <p className="font-bold text-white">
                        Список команд
                      </p>

                      <p className="mt-1 text-xs text-white/45">
                        Зарегистрировано: {teams.length}
                      </p>
                    </div>

                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      className={`h-5 w-5 text-[#55A4FE] transition-transform duration-300 ${
                        isTeamsExpanded ? "rotate-180" : ""
                      }`}
                    >
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </button>

                  {isTeamsExpanded && (
                    <div className="max-h-72 overflow-y-auto border-t border-white/10">
                      {teams.length === 0 ? (
                        <p className="px-5 py-6 text-sm text-white/40">
                          Пока нет зарегистрированных команд.
                        </p>
                      ) : (
                        <div className="divide-y divide-white/[0.06]">
                          {teams.map((team, index) => (
                            <div
                              key={team.id}
                              className="flex items-center gap-4 px-5 py-3"
                            >
                              <span className="text-xs font-black text-[#55A4FE]">
                                {String(index + 1).padStart(2, "0")}
                              </span>

                              <span className="font-semibold text-white">
                                {team.name}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {error && (
                  <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-400">
                    {error}
                  </div>
                )}

                {/* Управление первым туром */}
                <div className="mt-auto border-t border-white/10 pt-5">
                  <button
                    type="button"
                    onClick={handleLaunchGame}
                    disabled={
                      isLaunching || !canLaunchFirstRound || !gameState
                    }
                    className="h-14 w-full rounded-xl bg-[#0084FF] px-5 text-sm font-extrabold tracking-wide text-white shadow-md shadow-blue-950/30 transition-all hover:bg-[#0877DF] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
                  >
                    {isLaunching
                      ? "Запуск..."
                      : canLaunchFirstRound
                        ? "ЗАПУСТИТЬ ПЕРВЫЙ ТУР"
                        : "ПЕРВЫЙ ТУР УЖЕ ЗАПУЩЕН"}
                  </button>

                  <p className="mt-3 text-center text-xs text-white/35">
                    {canLaunchFirstRound
                      ? "После запуска участники получат уведомление."
                      : "Повторный запуск первого тура недоступен."}
                  </p>
                </div>
              </div>
            </section>

            {/* Второй тур */}
            <section className="flex min-h-[560px] flex-col overflow-hidden rounded-2xl border border-[#5B9FE8]/20 bg-[#0A1B3B]/95 shadow-[0_12px_32px_rgba(0,12,35,0.24)]">
              <div className="flex min-h-[104px] items-center border-b border-white/[0.08] px-5 py-5 sm:px-6">
                <div className="flex w-full items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-black uppercase tracking-[0.25em] text-[#55A4FE]">
                      Second round
                    </p>

                    <h2 className="mt-1 text-2xl font-black">
                      Второй тур
                    </h2>
                  </div>

                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#55A4FE]/30 bg-[#55A4FE]/[0.12] text-[#72B5FF] shadow-[0_4px_14px_rgba(0,132,255,0.12)] transition-colors hover:bg-[#55A4FE]/[0.18] sm:h-16 sm:w-16">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      className="h-8 w-8 sm:h-9 sm:w-9"
                    >
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </div>
                </div>
              </div>

              <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
                {/* Состояние второго тура */}
                <div className="rounded-2xl border border-[#55A4FE]/15 bg-[#10264B]/90 p-5">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/45">
                    Состояние второго тура
                  </p>

                  <div className="mt-3 flex items-center gap-3">
                    <span
                      className={`h-3 w-3 rounded-full ${
                        gameState?.status === "round2"
                          ? "animate-pulse bg-[#55A4FE]"
                          : gameState?.status === "finished"
                            ? "bg-[#39E875]"
                            : "bg-white/30"
                      }`}
                    />

                    <p className="text-2xl font-black text-white/60">
                      {gameState?.status === "round2"
                        ? "Идёт второй тур"
                        : gameState?.status === "finished"
                          ? "Игра завершена"
                          : "Ожидание допуска"}
                    </p>
                  </div>

                  <p className="mt-2 text-sm text-white/50">
                    {gameState?.status === "round2"
                      ? "Участники проходят задания второго тура."
                      : gameState?.status === "finished"
                        ? "Все игровые этапы завершены."
                        : "После завершения первого тура можно определить список допущенных команд."}
                  </p>
                </div>

                {/* Допуск команд */}
                <div className="rounded-2xl border border-[#55A4FE]/15 bg-[#10264B]/75 p-5">
                  <p className="font-bold text-white">
                    Допущенные команды
                  </p>

                  <p className="mt-2 text-sm text-white/45">
                    Выбор количества команд и применение результатов первого тура.
                  </p>

                  {isRound1Finished ? (
                    <Link
                      href="/admin/teams"
                      className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0084FF] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#006FE0]"
                    >
                      Выбрать команды во второй тур
                      <span aria-hidden="true">→</span>
                    </Link>
                  ) : (
                    <Link
                      href="/admin/teams"
                      className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#55A4FE] transition-colors hover:text-white"
                    >
                      Перейти к управлению командами
                      <span aria-hidden="true">→</span>
                    </Link>
                  )}
                </div>

                {/* Запуск второго тура */}
                <div className="mt-auto border-t border-white/10 pt-5">
                  <button
                    type="button"
                    onClick={() => router.push("/round2-promo")}
                    disabled
                    className="h-14 w-full cursor-not-allowed rounded-xl bg-[#0084FF]/40 px-5 text-sm font-extrabold tracking-wide text-white/50"
                  >
                    ЗАПУСТИТЬ ВТОРОЙ ТУР
                  </button>

                  <p className="mt-3 text-center text-xs text-white/35">
                    Запуск второго тура будет настроен отдельно.
                  </p>
                </div>
              </div>
            </section>

            {/* Блиц */}
            <section className="flex min-h-[560px] flex-col overflow-hidden rounded-2xl border border-[#5B9FE8]/20 bg-[#0A1B3B]/95 shadow-[0_12px_32px_rgba(0,12,35,0.24)]">
              <div className="flex min-h-[104px] items-center border-b border-white/[0.08] px-5 py-5 sm:px-6">
                <div className="flex w-full items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-black uppercase tracking-[0.25em] text-[#55A4FE]">
                      Blitz round
                    </p>
                    <h2 className="mt-1 text-2xl font-black">Блиц</h2>
                  </div>

                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#55A4FE]/30 bg-[#55A4FE]/[0.12] text-[#72B5FF] shadow-[0_4px_14px_rgba(0,132,255,0.12)] transition-colors hover:bg-[#55A4FE]/[0.18] sm:h-16 sm:w-16">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      className="h-8 w-8 sm:h-9 sm:w-9"
                    >
                      <path d="M12 3v18M3 12h18" />
                    </svg>
                  </div>
                </div>
              </div>

              <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
                <div className="rounded-2xl border border-[#55A4FE]/15 bg-[#10295A]/80 p-4">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/45">
                    Состояние блица
                  </p>

                  <div className="mt-3 flex items-center gap-3">
                    <span
                      className={`h-3 w-3 rounded-full ${
                        gameState?.status === "blitz"
                          ? "animate-pulse bg-[#55A4FE]"
                          : gameState?.status === "finished"
                            ? "bg-[#39E875]"
                            : "bg-white/30"
                      }`}
                    />
                    <p className="text-xl font-black text-white/70">
                      {gameState?.status === "blitz"
                        ? "Блиц проходит"
                        : gameState?.status === "finished"
                          ? "Игра завершена"
                          : "Ожидание результатов"}
                    </p>
                  </div>

                  <p className="mt-2 text-sm text-white/50">
                    Список участников блица будет определён после подведения итогов второго тура.
                  </p>
                </div>

                <div className="rounded-2xl border border-[#55A4FE]/15 bg-[#10264B]/75 p-4">
                  <p className="font-bold text-white">
                    Команды, проходящие в блиц
                  </p>
                  <p className="mt-1 text-xs text-white/45">
                    Заглушка списка — данные добавят после второго тура.
                  </p>

                  <div className="mt-3 space-y-2">
                    {[1, 2, 3].map((place) => (
                      <div
                        key={place}
                        className="flex items-center gap-3 rounded-xl border border-dashed border-white/10 bg-white/[0.03] px-3 py-3"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#55A4FE]/10 text-xs font-black text-[#55A4FE]">
                          {place}
                        </span>
                        <span className="text-sm text-white/40">
                          Ожидает результатов второго тура
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-auto border-t border-white/10 pt-4">
                  <Link
                    href="/round-blitz"
                    className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#0084FF] px-5 text-sm font-extrabold tracking-wide text-white shadow-md shadow-blue-950/30 transition-colors hover:bg-[#006FE0]"
                  >
                    ОТКРЫТЬ БЛИЦ
                    <span aria-hidden="true">→</span>
                  </Link>
                  <p className="mt-3 text-center text-xs text-white/35">
                    Состав команд пока отображается как заглушка.
                  </p>
                </div>
              </div>
            </section>
          </div>

          {/* Нижняя подпись */}
          <div className="mt-7 flex items-center justify-between border-t border-white/10 pt-5 text-xs text-white/30">
            <span>ChipaGame Administration</span>
            <span>Control Center</span>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}
