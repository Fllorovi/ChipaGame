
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
  access_status: "pending" | "denied" | "approved";
  is_disqualified: boolean;
  blitz_approved: boolean;
}

type RoundState = "waiting" | "starting" | "ending";

interface GameState {
  id: number;
  status:
    | "waiting"
    | "starting"
    | "round1"
    | "round1_finished"
    | "round2"
    | "blitz"
    | "finished";
  round1_state: RoundState;
  round2_state: RoundState;
  launch_at: string | null;
  round2_selection_completed: boolean;
}

interface TeamModal {
  title: string;
  teams: Team[];
  emptyMessage?: string;
  editable?: boolean;
}

export default function AdminPage() {
  const router = useRouter();

  const [teams, setTeams] = useState<Team[]>([]);
  const [gameState, setGameState] = useState<GameState | null>(null);

  const [isChecking, setIsChecking] = useState(true);
  const [isLaunching, setIsLaunching] = useState(false);
  const [isLaunchingSecondRound, setIsLaunchingSecondRound] = useState(false);

  const [teamModal, setTeamModal] = useState<TeamModal | null>(null);
  const [updatingTeams, setUpdatingTeams] = useState<string[]>([]);
  const [blitzError, setBlitzError] = useState("");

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
          .select(
            "id, name, created_at, access_status, is_disqualified, blitz_approved"
          )
          .order("created_at", { ascending: true }),

        supabase
          .from("game_state")
          .select(
            "id, status, round1_state, round2_state, launch_at, round2_selection_completed"
          )
          .eq("id", 1)
          .single(),
      ]);

      if (!active) return;

      if (teamResult.error) {
        console.error("Teams loading error:", teamResult.error);
        setError("Не удалось загрузить список команд.");
      } else {
        setTeams(
          (teamResult.data ?? []).map((team) => ({
            ...team,
            blitz_approved: team.blitz_approved === true,
          })) as Team[]
        );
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

  // Закрытие модального окна клавишей Escape
  useEffect(() => {
    if (!teamModal) return;

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setTeamModal(null);
      }
    }

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, [teamModal]);

  // Изменение допуска команды к блицу
  async function handleToggleBlitzTeam(teamId: string, checked: boolean) {
    if (updatingTeams.includes(teamId)) return;

    setUpdatingTeams((current) => [...current, teamId]);
    setBlitzError("");

    const supabase = createClient();

    const { data, error: updateError } = await supabase
      .from("teams")
      .update({
        blitz_approved: checked,
      })
      .eq("id", teamId)
      .eq("access_status", "approved")
      .eq("is_disqualified", false)
      .select("id")
      .maybeSingle();

    if (updateError || !data) {
      console.error("Blitz approval update error:", updateError);

      setBlitzError(
        updateError
          ? "Не удалось сохранить допуск команды. Проверьте права доступа и попробуйте ещё раз."
          : "Команда больше не подходит для участия в блице. Обновите список."
      );

      setUpdatingTeams((current) =>
        current.filter((id) => id !== teamId)
      );
      return;
    }

    setTeams((current) =>
      current.map((team) =>
        team.id === teamId
          ? { ...team, blitz_approved: checked }
          : team
      )
    );

    setTeamModal((current) => {
      if (!current || !current.editable) return current;

      return {
        ...current,
        teams: current.teams.map((team) =>
          team.id === teamId
            ? { ...team, blitz_approved: checked }
            : team
        ),
      };
    });

    setUpdatingTeams((current) =>
      current.filter((id) => id !== teamId)
    );
  }

  // Запуск первого тура
  async function handleLaunchGame() {
    if (isLaunching || gameState?.status !== "waiting") return;

    setIsLaunching(true);
    setError("");

    const supabase = createClient();
    const launchAt = new Date(Date.now() + 3000).toISOString();

    const { data, error: launchError } = await supabase
      .from("game_state")
      .update({
        round1_state: "starting",
        round1_started_at: null,
        round1_ends_at: null,
        launch_at: launchAt,
      })
      .eq("id", 1)
      .eq("round1_state", "waiting")
      .select(
        "id, status, round1_state, round2_state, launch_at, round2_selection_completed"
      )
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

  // Запуск второго тура после завершения отбора команд
  async function handleLaunchSecondRound() {
    if (
      isLaunchingSecondRound ||
      gameState?.round1_state !== "ending" ||
      gameState?.round2_selection_completed !== true ||
      gameState?.round2_state !== "waiting"
    ) {
      return;
    }

    setIsLaunchingSecondRound(true);
    setError("");

    const supabase = createClient();
    const launchAt = new Date(Date.now() + 3000).toISOString();

    const { data, error: launchError } = await supabase
      .from("game_state")
      .update({
        round2_state: "starting",
        launch_at: launchAt,
      })
      .eq("id", 1)
      .eq("round1_state", "ending")
      .eq("round2_state", "waiting")
      .eq("round2_selection_completed", true)
      .select(
        "id, status, round1_state, round2_state, launch_at, round2_selection_completed"
      )
      .maybeSingle();

    if (launchError) {
      console.error("Second round launch error:", launchError);
      setError("Не удалось запустить второй тур. Проверьте права доступа к game_state.");
      setIsLaunchingSecondRound(false);
      return;
    }

    if (!data) {
      setError(
        "Не удалось запустить второй тур: проверьте состояние первого тура, результат отбора и состояние второго тура."
      );
      setIsLaunchingSecondRound(false);
      return;
    }

    setGameState(data as GameState);
    setIsLaunchingSecondRound(false);
  }

  if (isChecking) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#020619] text-white">
        Проверка доступа...
      </main>
    );
  }

  const round1StatusInfo: Record<
    RoundState,
    { label: string; description: string; color: string; dot: string }
  > = {
    waiting: {
      label: "Ожидание",
      description: "Первый тур ожидает запуска администратором.",
      color: "text-[#39E875]",
      dot: "bg-[#39E875]",
    },
    starting: {
      label: "Первый тур идёт",
      description: "Участники выполняют задания первого тура.",
      color: "text-[#55A4FE]",
      dot: "animate-pulse bg-[#55A4FE]",
    },
    ending: {
      label: "Первый тур завершён",
      description:
        "Время первого тура истекло. Можно переходить к отбору команд.",
      color: "text-[#39E875]",
      dot: "bg-[#39E875]",
    },
  };

  const currentStatus = gameState
    ? round1StatusInfo[gameState.round1_state]
    : round1StatusInfo.waiting;

  const canLaunchFirstRound = gameState?.round1_state === "waiting";
  const isRound1Finished = gameState?.round1_state === "ending";

  const round2StatusInfo: Record<
    RoundState,
    { label: string; description: string; color: string; dot: string }
  > = {
    waiting: {
      label: "Ожидание допуска",
      description:
        "После завершения первого тура можно определить список допущенных команд.",
      color: "text-white/60",
      dot: "bg-white/30",
    },
    starting: {
      label: "Идёт второй тур",
      description: "Участники проходят задания второго тура.",
      color: "text-[#55A4FE]",
      dot: "animate-pulse bg-[#55A4FE]",
    },
    ending: {
      label: "Второй тур завершён",
      description: "Второй тур завершён. Можно переходить к следующему этапу.",
      color: "text-[#39E875]",
      dot: "bg-[#39E875]",
    },
  };

  const currentRound2Status = gameState
    ? round2StatusInfo[gameState.round2_state]
    : round2StatusInfo.waiting;

  const canLaunchSecondRound =
    gameState?.round1_state === "ending" &&
    gameState?.round2_selection_completed === true &&
    gameState?.round2_state === "waiting";

  // Объяснение, почему запуск второго тура пока недоступен
  const secondRoundLaunchDescription = !gameState
    ? "Состояние игры ещё не загружено."
    : gameState.round1_state !== "ending"
      ? "Сначала необходимо завершить первый тур."
      : !gameState.round2_selection_completed
        ? "Сначала необходимо провести отбор команд."
        : gameState.round2_state !== "waiting"
          ? "Второй тур уже запущен или завершён."
          : "После запуска участники перейдут на страницу вступительного видео.";

  // Команды, прошедшие во второй тур и не дисквалифицированные
  const blitzEligibleTeams = teams.filter(
    (team) =>
      team.access_status === "approved" &&
      team.is_disqualified === false
  );

  const blitzApprovedCount = blitzEligibleTeams.filter(
    (team) => team.blitz_approved
  ).length;

  const navLinkClass =
    "inline-flex items-center justify-center rounded-xl border px-4 py-2.5 text-sm font-bold transition-all duration-200";

  const activeNavClass =
    "border-[#55A4FE]/40 bg-[#234C70] text-white shadow-[0_4px_16px_rgba(0,132,255,0.16)]";

  const inactiveNavClass =
    "border-white/10 bg-white/[0.04] text-white/60 hover:border-[#55A4FE]/30 hover:bg-[#55A4FE]/10 hover:text-white";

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

          {/* Единая навигация админки */}
          <nav
            aria-label="Навигация администратора"
            className="mb-7 border-b border-white/10 pb-4"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/admin"
                aria-current="page"
                className={`${navLinkClass} ${activeNavClass}`}
              >
                Управление игрой
              </Link>

              <Link
                href="/admin/teams"
                className={`${navLinkClass} ${inactiveNavClass}`}
              >
                Управление командами
              </Link>

              <Link
                href="/admin/stages"
                className={`${navLinkClass} ${inactiveNavClass}`}
              >
                Редактирование туров
              </Link>

              <Link
                href="/admin/devtools"
                className={`${navLinkClass} ${inactiveNavClass}`}
              >
                DevTools
              </Link>
            </div>
          </nav>

          {/* Карточки игровых этапов */}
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

                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#55A4FE]/30 bg-[#55A4FE]/[0.12] text-[#72B5FF] shadow-[0_4px_14px_rgba(0,132,255,0.12)] sm:h-16 sm:w-16">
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
                <div className="rounded-2xl border border-[#55A4FE]/15 bg-[#10264B]/90 p-5">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/45">
                    Состояние первого тура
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

                <button
                  type="button"
                  onClick={() =>
                    setTeamModal({
                      title: "Команды первого тура",
                      teams,
                      emptyMessage: "Пока нет зарегистрированных команд.",
                    })
                  }
                  className="group flex w-full items-center justify-between rounded-2xl border border-[#55A4FE]/20 bg-[#10264B]/75 px-5 py-5 text-left transition-all hover:border-[#55A4FE]/50 hover:bg-[#15345F]"
                >
                  <div>
                    <p className="font-bold text-white">
                      Показать список команд
                    </p>

                    <p className="mt-1 text-sm text-white/45">
                      Зарегистрировано: {teams.length}
                    </p>
                  </div>

                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#55A4FE]/20 bg-[#55A4FE]/10 text-[#55A4FE] transition-transform group-hover:translate-x-1">
                    →
                  </span>
                </button>

                {error && (
                  <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-400">
                    {error}
                  </div>
                )}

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

                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#55A4FE]/30 bg-[#55A4FE]/[0.12] text-[#72B5FF] shadow-[0_4px_14px_rgba(0,132,255,0.12)] sm:h-16 sm:w-16">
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
                <div className="rounded-2xl border border-[#55A4FE]/15 bg-[#10264B]/90 p-5">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/45">
                    Состояние второго тура
                  </p>

                  <div className="mt-3 flex items-center gap-3">
                    <span
                      className={`h-3 w-3 rounded-full ${currentRound2Status.dot}`}
                    />

                    <p
                      className={`text-2xl font-black ${currentRound2Status.color}`}
                    >
                      {currentRound2Status.label}
                    </p>
                  </div>

                  <p className="mt-2 text-sm text-white/50">
                    {currentRound2Status.description}
                  </p>
                </div>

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

                {error && (
                  <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-400">
                    {error}
                  </div>
                )}

                <div className="mt-auto border-t border-white/10 pt-5">
                  <button
                    type="button"
                    onClick={handleLaunchSecondRound}
                    disabled={
                      isLaunchingSecondRound ||
                      !canLaunchSecondRound ||
                      !gameState
                    }
                    className="h-14 w-full rounded-xl bg-[#0084FF] px-5 text-sm font-extrabold tracking-wide text-white shadow-md shadow-blue-950/30 transition-all hover:bg-[#0877DF] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
                  >
                    {isLaunchingSecondRound
                      ? "Запуск..."
                      : canLaunchSecondRound
                        ? "ЗАПУСТИТЬ ВТОРОЙ ТУР"
                        : gameState?.round2_state === "starting" ||
                            gameState?.round2_state === "ending"
                          ? "ВТОРОЙ ТУР УЖЕ ЗАПУЩЕН"
                          : "ЗАПУСК НЕДОСТУПЕН"}
                  </button>

                  <p className="mt-3 text-center text-xs text-white/35">
                    {secondRoundLaunchDescription}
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

                    <h2 className="mt-1 text-2xl font-black">
                      Блиц
                    </h2>
                  </div>

                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#55A4FE]/30 bg-[#55A4FE]/[0.12] text-[#72B5FF] shadow-[0_4px_14px_rgba(0,132,255,0.12)] sm:h-16 sm:w-16">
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
                    Состав участников блица определяется администратором из команд, прошедших во второй тур.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setBlitzError("");

                    setTeamModal({
                      title: "Команды блица",
                      teams: blitzEligibleTeams,
                      emptyMessage: gameState?.round2_selection_completed
                        ? "Нет команд, допущенных во второй тур."
                        : "Список команд станет доступен после завершения отбора во второй тур.",
                      editable: true,
                    });
                  }}
                  className="group flex w-full items-center justify-between rounded-2xl border border-[#55A4FE]/20 bg-[#10264B]/75 px-5 py-5 text-left transition-all hover:border-[#55A4FE]/50 hover:bg-[#15345F]"
                >
                  <div>
                    <p className="font-bold text-white">
                      Настроить список команд
                    </p>

                    <p className="mt-1 text-sm text-white/45">
                      Допущено к блицу: {blitzApprovedCount} из {blitzEligibleTeams.length}
                    </p>
                  </div>

                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#55A4FE]/20 bg-[#55A4FE]/10 text-[#55A4FE] transition-transform group-hover:translate-x-1">
                    →
                  </span>
                </button>

                <div className="mt-auto border-t border-white/10 pt-4">
                  <Link
                    href="/round-blitz"
                    className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#0084FF] px-5 text-sm font-extrabold tracking-wide text-white shadow-md shadow-blue-950/30 transition-colors hover:bg-[#006FE0]"
                  >
                    ОТКРЫТЬ БЛИЦ
                    <span aria-hidden="true">→</span>
                  </Link>

                  <p className="mt-3 text-center text-xs text-white/35">
                    Только отмеченные команды получат доступ к блицу.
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

      {/* Модальное окно со списком команд */}
      {teamModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#020817]/80 px-4 py-6 backdrop-blur-sm"
          onClick={() => setTeamModal(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="team-modal-title"
            onClick={(event) => event.stopPropagation()}
            className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-[#55A4FE]/25 bg-gradient-to-br from-[#142D53] to-[#091A36] shadow-[0_25px_100px_rgba(0,0,0,0.6)]"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-5 sm:px-7">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.25em] text-[#55A4FE]">
                  CHIPAGAME / TEAMS
                </p>

                <h2
                  id="team-modal-title"
                  className="mt-2 text-xl font-black text-white sm:text-2xl"
                >
                  {teamModal.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setTeamModal(null)}
                aria-label="Закрыть окно"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-xl text-white/60 transition-colors hover:border-white/20 hover:bg-white/10 hover:text-white"
              >
                ×
              </button>
            </div>

            <div className="max-h-[70vh] overflow-y-auto p-5 sm:p-7">
              {teamModal.editable && (
                <div className="mb-5 rounded-xl border border-[#55A4FE]/15 bg-[#0B1D3A]/70 p-4">
                  <p className="font-bold text-white">
                    Допуск к блицу
                  </p>

                  <p className="mt-1 text-sm text-white/45">
                    Отметь команды, которым разрешено участвовать в блице. Изменения сохраняются автоматически.
                  </p>

                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-sm text-white/55">
                      Выбрано команд
                    </span>

                    <span className="text-lg font-black text-[#55A4FE]">
                      {teamModal.teams.filter((team) => team.blitz_approved).length}
                    </span>
                  </div>
                </div>
              )}

              {blitzError && teamModal.editable && (
                <div className="mb-4 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-400">
                  {blitzError}
                </div>
              )}

              {teamModal.teams.length > 0 ? (
                <div className="space-y-2">
                  {teamModal.teams.map((team, index) => (
                    <div
                      key={team.id}
                      className="flex items-center gap-4 rounded-xl border border-[#55A4FE]/10 bg-[#0B1D3A]/70 px-4 py-3 transition-colors hover:bg-[#12305A]"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#55A4FE]/10 text-sm font-black text-[#55A4FE]">
                        {String(index + 1).padStart(2, "0")}
                      </span>

                      <span className="min-w-0 flex-1 font-semibold text-white">
                        {team.name}
                      </span>

                      {teamModal.editable ? (
                        <label className="flex shrink-0 cursor-pointer items-center gap-3">
                          <span className="hidden text-xs font-semibold text-white/45 sm:inline">
                            {team.blitz_approved ? "Допущена" : "Не допущена"}
                          </span>

                          <input
                            type="checkbox"
                            checked={team.blitz_approved}
                            disabled={updatingTeams.includes(team.id)}
                            onChange={(event) =>
                              handleToggleBlitzTeam(
                                team.id,
                                event.target.checked
                              )
                            }
                            className="h-5 w-5 cursor-pointer accent-[#087CE8] disabled:cursor-wait disabled:opacity-50"
                            aria-label={`Допуск команды ${team.name} к блицу`}
                          />
                        </label>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center py-10 text-center">
                  <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#55A4FE]/20 bg-[#55A4FE]/10 text-3xl text-[#55A4FE]">
                    ?
                  </div>

                  <p className="max-w-sm text-sm leading-6 text-white/55">
                    {teamModal.emptyMessage}
                  </p>
                </div>
              )}
            </div>

            <div className="border-t border-white/10 px-6 py-4 sm:px-7">
              <div className="flex items-center justify-between">
                <span className="text-xs text-white/35">
                  Команд: {teamModal.teams.length}
                </span>

                <button
                  type="button"
                  onClick={() => setTeamModal(null)}
                  className="rounded-xl bg-[#087CE8] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#0069CE]"
                >
                  Закрыть
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      <Footer />
    </>
  );
}
